const MAX_ARCHIVE_BYTES = 15 * 1024 * 1024;
const MAX_ENTRY_BYTES = 12 * 1024 * 1024;
const MAX_TOTAL_BYTES = 24 * 1024 * 1024;
const MAX_SPREADSHEET_ROWS = 100_000;
const MAX_SPREADSHEET_CELLS = 1_000_000;
const ZIP_EOCD = 0x06054b50;
const ZIP_CENTRAL = 0x02014b50;
const ZIP_LOCAL = 0x04034b50;
const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
});

/**
 * @param {Uint8Array} bytes
 */
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * @param {DataView} view
 * @param {number} offset
 */
function assertRange(view, offset) {
  if (offset < 0 || offset + 4 > view.byteLength) {
    throw new Error('This file is incomplete or is not a supported ZIP document.');
  }
}

/**
 * @param {DataView} view
 */
function findCentralDirectory(view) {
  const minimum = Math.max(0, view.byteLength - 22 - 65_535);
  for (let offset = view.byteLength - 22; offset >= minimum; offset -= 1) {
    if (view.getUint32(offset, true) === ZIP_EOCD) {
      const disk = view.getUint16(offset + 4, true);
      const directoryDisk = view.getUint16(offset + 6, true);
      const diskEntries = view.getUint16(offset + 8, true);
      const entryCount = view.getUint16(offset + 10, true);
      const directorySize = view.getUint32(offset + 12, true);
      const directoryOffset = view.getUint32(offset + 16, true);
      if (disk !== 0 || directoryDisk !== 0 || diskEntries !== entryCount) {
        throw new Error('Multi-volume ZIP documents are not supported.');
      }
      if (entryCount === 0xffff || directoryOffset === 0xffffffff) {
        throw new Error('ZIP64 documents are not supported by this browser tool.');
      }
      if (directoryOffset + directorySize > view.byteLength) {
        throw new Error('This document has an invalid ZIP directory.');
      }
      return { entryCount, directoryOffset };
    }
  }
  throw new Error('This file is not a supported Office or OpenDocument archive.');
}

/**
 * @param {Uint8Array} compressed
 * @param {number} expectedSize
 */
async function inflateRaw(compressed, expectedSize) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser does not support local document decompression.');
  }

  let decompressor;
  try {
    decompressor = new DecompressionStream('deflate-raw');
  } catch {
    throw new Error('This browser does not support the compression used by this document.');
  }
  const stream = new Blob([compressed]).stream().pipeThrough(decompressor);
  const reader = stream.getReader();
  /** @type {Uint8Array[]} */
  const chunks = [];
  let size = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_ENTRY_BYTES || size > expectedSize) {
        await reader.cancel();
        throw new Error('An expanded document part is larger than the supported limit.');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  if (size !== expectedSize) {
    throw new Error('A document part could not be decompressed completely.');
  }
  const output = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

/**
 * @param {File} file
 * @param {(path: string) => boolean} selectEntry
 */
export async function readSelectedZipEntries(file, selectEntry) {
  if (file.size > MAX_ARCHIVE_BYTES) {
    throw new Error('Choose a document smaller than 15 MB.');
  }

  const buffer = await file.arrayBuffer();
  const view = new DataView(buffer);
  const { entryCount, directoryOffset } = findCentralDirectory(view);
  if (entryCount > 20_000) {
    throw new Error('This archive contains too many entries to inspect safely.');
  }

  const decoder = new TextDecoder();
  const results = new Map();
  let cursor = directoryOffset;
  let expandedTotal = 0;

  for (let index = 0; index < entryCount; index += 1) {
    assertRange(view, cursor);
    if (view.getUint32(cursor, true) !== ZIP_CENTRAL) {
      throw new Error('This document has a malformed ZIP directory.');
    }
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const expectedCrc = view.getUint32(cursor + 16, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const nameStart = cursor + 46;
    const nameEnd = nameStart + nameLength;
    if (nameEnd + extraLength + commentLength > view.byteLength) {
      throw new Error('This document has a malformed ZIP entry.');
    }
    const path = decoder.decode(new Uint8Array(buffer, nameStart, nameLength));
    cursor = nameEnd + extraLength + commentLength;
    if (!selectEntry(path)) continue;
    if (flags & 1) throw new Error('Password-protected documents cannot be opened here.');
    if (uncompressedSize > MAX_ENTRY_BYTES) {
      throw new Error('A document part is larger than the supported 12 MB limit.');
    }
    expandedTotal += uncompressedSize;
    if (expandedTotal > MAX_TOTAL_BYTES) {
      throw new Error('The expanded document is larger than the supported 24 MB limit.');
    }

    assertRange(view, localOffset);
    if (view.getUint32(localOffset, true) !== ZIP_LOCAL) {
      throw new Error('This document has a malformed ZIP entry.');
    }
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const contentStart = localOffset + 30 + localNameLength + localExtraLength;
    const contentEnd = contentStart + compressedSize;
    if (contentEnd > view.byteLength) {
      throw new Error('This document has a truncated ZIP entry.');
    }
    const compressed = new Uint8Array(buffer, contentStart, compressedSize);
    let bytes;
    if (method === 0) bytes = compressed.slice();
    else if (method === 8) bytes = await inflateRaw(compressed, uncompressedSize);
    else throw new Error(`ZIP compression method ${method} is not supported.`);

    if (bytes.byteLength !== uncompressedSize) {
      throw new Error('A document part has an unexpected size.');
    }
    if (crc32(bytes) !== expectedCrc) {
      throw new Error('A document part failed its integrity check.');
    }
    results.set(path, new TextDecoder('utf-8').decode(bytes));
  }

  return results;
}

/**
 * @param {string} xml
 */
function parseXml(xml) {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  if (
    !document.documentElement ||
    document.documentElement.localName === 'parsererror' ||
    document.getElementsByTagName('parsererror').length
  ) {
    throw new Error('A document XML part could not be read.');
  }
  return document;
}

/**
 * @param {Element} element
 * @param {Set<string>} textNames
 */
function collectInlineText(element, textNames) {
  const name = element.localName;
  if (textNames.has(name)) return element.textContent ?? '';
  if (name === 'tab' || name === 'tabChar') return '\t';
  if (name === 'br' && element.getAttribute('type') === 'page') {
    return '\n\n--- Page break ---\n\n';
  }
  if (name === 'br' || name === 'cr' || name === 'lineBreak') return '\n';
  if (name === 's') {
    const count = Number(element.getAttribute('c') ?? 1);
    return ' '.repeat(Math.min(Math.max(count, 1), 100));
  }
  return [...element.children].map(child => collectInlineText(child, textNames)).join('');
}

/**
 * @param {string} xml
 * @param {string[]} paragraphNames
 * @param {string[]} textNames
 */
function extractParagraphs(xml, paragraphNames, textNames = ['t']) {
  const document = parseXml(xml);
  const paragraphs = [...document.getElementsByTagName('*')].filter(element =>
    paragraphNames.includes(element.localName),
  );
  const textElements = new Set(textNames);
  return paragraphs
    .map(paragraph => collectInlineText(paragraph, textElements).trimEnd())
    .filter(Boolean)
    .join('\n');
}

/**
 * @param {Element|null} element
 * @param {string} name
 */
function directChildren(element, name) {
  if (!element) return [];
  return [...element.children].filter(child => child.localName === name);
}

/**
 * @param {Element|null} element
 * @param {string} name
 */
function firstDirectChild(element, name) {
  return directChildren(element, name)[0] ?? null;
}

/**
 * @param {Element} element
 * @param {string} name
 */
function getAttributeByLocalName(element, name) {
  const direct = element.getAttribute(name);
  if (direct !== null) return direct;
  return [...element.attributes].find(attribute => attribute.localName === name)?.value ?? null;
}

/**
 * @param {Element} element
 */
function getRelationshipId(element) {
  const namespacedId = [...element.attributes].find(
    attribute => attribute.localName === 'id' && attribute.name.includes(':'),
  );
  return namespacedId?.value ?? getAttributeByLocalName(element, 'id');
}

/**
 * @param {string} sourcePart
 * @param {string} target
 */
function resolvePackagePath(sourcePart, target) {
  let decodedTarget;
  try {
    decodedTarget = decodeURIComponent(target.split(/[?#]/u, 1)[0]);
  } catch {
    throw new Error('A document relationship contains an invalid path.');
  }
  if (decodedTarget.includes('\\')) {
    throw new Error('A document relationship contains an invalid path.');
  }
  const segments = decodedTarget.startsWith('/') ? [] : sourcePart.split('/').slice(0, -1);
  for (const segment of decodedTarget.replace(/^\/+/, '').split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') {
      if (segments.length === 0) {
        throw new Error('A document relationship points outside its archive.');
      }
      segments.pop();
    } else {
      segments.push(segment);
    }
  }
  return segments.join('/');
}

/**
 * @param {Map<string, string>} entries
 * @param {string} sourcePart
 */
function readRelationships(entries, sourcePart) {
  const parts = sourcePart.split('/');
  const fileName = parts.pop();
  const relationshipPath = `${parts.length ? `${parts.join('/')}/` : ''}_rels/${fileName}.rels`;
  const xml = entries.get(relationshipPath);
  if (!xml) return new Map();
  const relationships = new Map();
  for (const relationship of [...parseXml(xml).getElementsByTagName('*')].filter(
    element => element.localName === 'Relationship',
  )) {
    const id = relationship.getAttribute('Id');
    const target = relationship.getAttribute('Target');
    if (!id || !target || relationship.getAttribute('TargetMode') === 'External') continue;
    relationships.set(id, {
      path: resolvePackagePath(sourcePart, target),
      type: relationship.getAttribute('Type') ?? '',
    });
  }
  return relationships;
}

/**
 * @param {string} cellReference
 */
function spreadsheetColumn(cellReference) {
  const letters = cellReference.match(/^([A-Z]{1,3})\d+$/iu)?.[1]?.toUpperCase();
  if (!letters) return null;
  let column = 0;
  for (const letter of letters) column = column * 26 + letter.charCodeAt(0) - 64;
  return column;
}

/**
 * @param {string} xml
 * @param {string[]} sharedStrings
 * @param {{ count: number }} [cellCounter]
 */
function extractSpreadsheetRows(xml, sharedStrings, cellCounter = { count: 0 }) {
  const document = parseXml(xml);
  const sheetData = [...document.getElementsByTagName('*')].find(
    element => element.localName === 'sheetData',
  );
  if (!sheetData) return [];
  const rows = [];
  let nextRowNumber = 1;
  for (const rowElement of directChildren(sheetData, 'row')) {
    const rowNumber = Number(rowElement.getAttribute('r')) || nextRowNumber;
    if (rowNumber < nextRowNumber || rowNumber > MAX_SPREADSHEET_ROWS) {
      throw new Error(
        `A worksheet exceeds the ${MAX_SPREADSHEET_ROWS.toLocaleString()}-row limit.`,
      );
    }
    while (nextRowNumber < rowNumber) {
      rows.push([]);
      nextRowNumber += 1;
    }
    /** @type {string[]} */
    const row = [];
    let nextColumn = 1;
    for (const cell of directChildren(rowElement, 'c')) {
      cellCounter.count += 1;
      if (cellCounter.count > MAX_SPREADSHEET_CELLS) {
        throw new Error('A workbook exceeds the 1,000,000-cell extraction limit.');
      }
      const reference = cell.getAttribute('r') ?? '';
      const position = spreadsheetColumn(reference) ?? nextColumn;
      if (position > 16_384) {
        throw new Error('A worksheet contains a cell beyond Excel’s 16,384-column limit.');
      }
      while (row.length < position - 1) row.push('');
      const type = cell.getAttribute('t');
      const value = firstDirectChild(cell, 'v');
      const inline = firstDirectChild(cell, 'is');
      let text = value?.textContent ?? '';
      if (type === 's' && text) text = sharedStrings[Number(text)] ?? '';
      else if (type === 'inlineStr' && inline) {
        text = collectInlineText(inline, new Set(['t']));
      } else if (type === 'b') {
        text = text === '1' ? 'TRUE' : text === '0' ? 'FALSE' : text;
      }
      row[position - 1] = text;
      nextColumn = position + 1;
    }
    rows.push(row);
    nextRowNumber = rowNumber + 1;
  }
  return rows;
}

/**
 * @param {string[][]} rows
 * @param {'text'|'csv'|'json'} format
 */
export function formatSpreadsheetRows(rows, format = 'text') {
  if (format === 'json') return JSON.stringify(rows, null, 2);
  if (format === 'text') return rows.map(row => row.join('\t')).join('\n');
  if (format !== 'csv') throw new Error('Choose text, CSV, or JSON output.');
  return rows
    .map(row =>
      row
        .map(value => {
          let text = value;
          const leadingTrimmed = text.replace(/^[\t\r\n ]+/u, '');
          const numericNegative = /^-\d+(?:\.\d+)?(?:e[+-]?\d+)?$/iu.test(leadingTrimmed);
          if (
            /^[\t\r\n ]*[=+@]/u.test(text) ||
            (leadingTrimmed.startsWith('-') && !numericNegative)
          ) {
            text = `'${text}`;
          }
          return /[",\r\n]/u.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
        })
        .join(','),
    )
    .join('\r\n');
}

/**
 * @param {Map<string, string>} entries
 */
function extractXlsx(entries) {
  const workbookXml = entries.get('xl/workbook.xml');
  if (!workbookXml) throw new Error('No spreadsheet workbook information was found.');
  const workbookPart = 'xl/workbook.xml';
  const relationships = readRelationships(entries, workbookPart);
  const sharedXml = entries.get('xl/sharedStrings.xml');
  const sharedStrings = sharedXml
    ? [...parseXml(sharedXml).getElementsByTagName('*')]
        .filter(element => element.localName === 'si')
        .map(element => collectInlineText(element, new Set(['t'])))
    : [];
  const workbook = parseXml(workbookXml);
  const sheetList = [...workbook.getElementsByTagName('*')].find(
    element => element.localName === 'sheets',
  );
  const declarations = sheetList ? directChildren(sheetList, 'sheet') : [];
  if (!declarations.length) throw new Error('No spreadsheet sheets were found in this file.');

  const cellCounter = { count: 0 };
  const sheets = [];
  for (const declaration of declarations) {
    const relationshipId = getRelationshipId(declaration);
    const relationship = relationshipId ? relationships.get(relationshipId) : null;
    if (!relationship || !relationship.type.endsWith('/worksheet')) continue;
    const xml = entries.get(relationship.path);
    if (!xml) throw new Error('A spreadsheet sheet could not be found in the workbook archive.');
    const name = declaration.getAttribute('name')?.trim() || `Sheet ${sheets.length + 1}`;
    sheets.push({ name, rows: extractSpreadsheetRows(xml, sharedStrings, cellCounter) });
  }
  if (!sheets.length) throw new Error('No readable spreadsheet sheets were found in this file.');
  return sheets;
}

/**
 * @param {string} xml
 */
function readWordNumbering(xml) {
  /** @type {Map<string, Map<number, { format: string; label: string }>>} */
  const abstractFormats = new Map();
  const document = parseXml(xml);
  for (const abstract of [...document.getElementsByTagName('*')].filter(
    element => element.localName === 'abstractNum',
  )) {
    const abstractId = getAttributeByLocalName(abstract, 'abstractNumId');
    if (!abstractId) continue;
    const levels = new Map();
    for (const level of directChildren(abstract, 'lvl')) {
      const number = Number(getAttributeByLocalName(level, 'ilvl')) || 0;
      const formatElement = firstDirectChild(level, 'numFmt');
      const labelElement = firstDirectChild(level, 'lvlText');
      const format = (formatElement && getAttributeByLocalName(formatElement, 'val')) || 'decimal';
      const label = (labelElement && getAttributeByLocalName(labelElement, 'val')) || '%1.';
      levels.set(number, { format, label });
    }
    abstractFormats.set(abstractId, levels);
  }
  /** @type {Map<string, Map<number, { format: string; label: string }>>} */
  const numbering = new Map();
  for (const item of [...document.getElementsByTagName('*')].filter(
    element => element.localName === 'num',
  )) {
    const numberId = getAttributeByLocalName(item, 'numId');
    const abstractElement = firstDirectChild(item, 'abstractNumId');
    const abstractId = abstractElement && getAttributeByLocalName(abstractElement, 'val');
    const formats = abstractId ? abstractFormats.get(abstractId) : null;
    if (numberId && formats) numbering.set(numberId, formats);
  }
  return numbering;
}

/**
 * @param {number} value
 * @param {string} format
 */
function formatListNumber(value, format) {
  if (format === 'lowerLetter' || format === 'upperLetter') {
    let number = value;
    let label = '';
    while (number > 0) {
      number -= 1;
      label = String.fromCharCode(97 + (number % 26)) + label;
      number = Math.floor(number / 26);
    }
    return format === 'upperLetter' ? label.toUpperCase() : label;
  }
  if (format === 'lowerRoman' || format === 'upperRoman') {
    const values = [
      [1000, 'M'],
      [900, 'CM'],
      [500, 'D'],
      [400, 'CD'],
      [100, 'C'],
      [90, 'XC'],
      [50, 'L'],
      [40, 'XL'],
      [10, 'X'],
      [9, 'IX'],
      [5, 'V'],
      [4, 'IV'],
      [1, 'I'],
    ];
    let remainder = value;
    let label = '';
    for (const [amount, symbol] of values) {
      while (remainder >= amount) {
        label += symbol;
        remainder -= amount;
      }
    }
    return format === 'lowerRoman' ? label.toLowerCase() : label;
  }
  return String(value);
}

/**
 * @param {Element} paragraph
 * @param {Map<string, Map<number, { format: string; label: string }>>} numbering
 * @param {Map<string, number[]>} counters
 */
function extractWordParagraph(paragraph, numbering, counters) {
  const text = collectInlineText(paragraph, new Set(['t', 'delText', 'instrText'])).trimEnd();
  if (!text) return '';
  const properties = firstDirectChild(paragraph, 'pPr');
  const styleElement = firstDirectChild(properties, 'pStyle');
  const style = (styleElement && getAttributeByLocalName(styleElement, 'val')) || '';
  const heading = style.match(/heading\s*([1-6])/iu);
  if (heading) return `${'#'.repeat(Number(heading[1]))} ${text}`;
  if (/^title$/iu.test(style)) return `# ${text}`;
  if (/^subtitle$/iu.test(style)) return `_${text}_`;

  const numProperties = firstDirectChild(properties, 'numPr');
  const numberIdElement = firstDirectChild(numProperties, 'numId');
  const levelElement = firstDirectChild(numProperties, 'ilvl');
  const numberId = numberIdElement && getAttributeByLocalName(numberIdElement, 'val');
  const level = Number((levelElement && getAttributeByLocalName(levelElement, 'val')) || 0);
  const levels = numberId ? numbering.get(numberId) : null;
  const listFormat = levels?.get(level);
  if (!numberId || !listFormat) return text;

  const values = counters.get(numberId) ?? [];
  values.length = Math.max(values.length, level + 1);
  values[level] = (values[level] ?? 0) + 1;
  values.length = level + 1;
  counters.set(numberId, values);
  const marker =
    listFormat.format === 'bullet'
      ? '•'
      : listFormat.label.replace(/%(\d+)/gu, (_, order) => {
          const number = values[Number(order) - 1] ?? 1;
          return formatListNumber(number, listFormat.format);
        });
  return `${'  '.repeat(level)}${marker} ${text}`;
}

/**
 * @param {Element} table
 * @param {Map<string, Map<number, { format: string; label: string }>>} numbering
 * @param {Map<string, number[]>} counters
 */
function extractWordTable(table, numbering, counters) {
  const rows = directChildren(table, 'tr')
    .map(row =>
      directChildren(row, 'tc').map(cell =>
        [...cell.children]
          .map(child => {
            if (child.localName === 'p') return extractWordParagraph(child, numbering, counters);
            if (child.localName === 'tbl') return extractWordTable(child, numbering, counters);
            return '';
          })
          .filter(Boolean)
          .join(' / ')
          .replaceAll('|', '\\|')
          .replace(/\r?\n/gu, ' / '),
      ),
    )
    .filter(row => row.length);
  if (!rows.length) return '';
  const width = Math.max(...rows.map(row => row.length));
  const normalized = rows.map(row => Array.from({ length: width }, (_, index) => row[index] ?? ''));
  const divider = Array.from({ length: width }, () => '---');
  return [normalized[0], divider, ...normalized.slice(1)]
    .map(row => `| ${row.join(' | ')} |`)
    .join('\n');
}

/**
 * @param {Map<string, string>} entries
 */
function extractDocx(entries) {
  const xml = entries.get('word/document.xml');
  if (!xml) throw new Error('No Word document text was found in this file.');
  const numberingXml = entries.get('word/numbering.xml');
  const numbering = numberingXml ? readWordNumbering(numberingXml) : new Map();
  const document = parseXml(xml);
  const body = [...document.getElementsByTagName('*')].find(
    element => element.localName === 'body',
  );
  if (!body) return extractParagraphs(xml, ['p'], ['t', 'delText', 'instrText']);
  const counters = new Map();
  return [...body.children]
    .map(block => {
      if (block.localName === 'p') return extractWordParagraph(block, numbering, counters);
      if (block.localName === 'tbl') return extractWordTable(block, numbering, counters);
      return '';
    })
    .filter(Boolean)
    .join('\n\n');
}

/**
 * @param {{ text: string; notes?: string }[]} slides
 * @param {boolean} includeNotes
 */
export function formatPresentationSlides(slides, includeNotes = true) {
  return slides
    .map((slide, index) => {
      const parts = [`Slide ${index + 1}`, slide.text].filter(Boolean);
      if (includeNotes && slide.notes) parts.push(`Speaker notes:\n${slide.notes}`);
      return parts.join('\n');
    })
    .join('\n\n');
}

/**
 * @param {Element} notesSlide
 */
function extractSpeakerNotes(notesSlide) {
  return [...notesSlide.getElementsByTagName('*')]
    .filter(element => element.localName === 'sp')
    .map(shape => {
      const placeholder = [...shape.getElementsByTagName('*')].find(
        element => element.localName === 'ph',
      );
      const placeholderType = placeholder?.getAttribute('type');
      if (placeholderType && placeholderType !== 'body') return '';
      const textBody = firstDirectChild(shape, 'txBody');
      if (!textBody) return '';
      return directChildren(textBody, 'p')
        .map(paragraph => collectInlineText(paragraph, new Set(['t'])).trim())
        .filter(Boolean)
        .join('\n');
    })
    .filter(Boolean)
    .join('\n');
}

/**
 * @param {Map<string, string>} entries
 */
function extractPptx(entries) {
  const presentationPart = 'ppt/presentation.xml';
  const presentationXml = entries.get(presentationPart);
  if (!presentationXml) throw new Error('No presentation order was found in this file.');
  const relationships = readRelationships(entries, presentationPart);
  const presentation = parseXml(presentationXml);
  const slideList = [...presentation.getElementsByTagName('*')].find(
    element => element.localName === 'sldIdLst',
  );
  const slideDeclarations = slideList ? directChildren(slideList, 'sldId') : [];
  if (!slideDeclarations.length) throw new Error('No presentation slides were found in this file.');
  const slideParts = slideDeclarations.map(declaration => {
    const id = getRelationshipId(declaration);
    const relationship = id ? relationships.get(id) : null;
    if (!relationship || !relationship.type.endsWith('/slide')) {
      throw new Error('A presentation slide could not be resolved from its relationship.');
    }
    return relationship.path;
  });

  const notePartsBySlide = new Map();
  for (const [path, xml] of entries) {
    if (!/^ppt\/notesSlides\/notesSlide[^/]+\.xml$/iu.test(path)) continue;
    const noteRelationships = readRelationships(entries, path);
    const slideRelationship = [...noteRelationships.values()].find(item =>
      item.type.endsWith('/slide'),
    );
    if (slideRelationship) {
      notePartsBySlide.set(slideRelationship.path, extractSpeakerNotes(parseXml(xml)));
    }
  }

  const slides = slideParts.map(path => {
    const xml = entries.get(path);
    if (!xml) throw new Error('A presentation slide is missing from this archive.');
    return {
      text: extractParagraphs(xml, ['p'], ['t']),
      notes: notePartsBySlide.get(path) ?? '',
    };
  });
  return slides;
}

/**
 * @param {string} xml
 */
function extractOpenDocumentText(xml) {
  const document = parseXml(xml);
  const paragraphs = [...document.getElementsByTagName('*')].filter(element =>
    ['p', 'h'].includes(element.localName),
  );
  const readNode = node => {
    if (node.nodeType === 3) return node.nodeValue ?? '';
    if (node.nodeType !== 1) return '';
    const element = /** @type {Element} */ (node);
    if (element.localName === 's') {
      const count = Number(element.getAttribute('c') ?? 1);
      return ' '.repeat(Math.min(Math.max(count, 1), 100));
    }
    if (element.localName === 'tab') return '\t';
    if (element.localName === 'line-break') return '\n';
    return [...element.childNodes].map(readNode).join('');
  };
  return paragraphs
    .map(paragraph => [...paragraph.childNodes].map(readNode).join('').trimEnd())
    .filter(Boolean)
    .join('\n');
}

/**
 * @param {File} file
 */
export async function parseOfficeDocument(file) {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';

  if (extension === 'hwp') {
    throw new Error(
      'Classic .hwp files use a binary format that this local extractor cannot parse. In Hancom Office, save a copy as .hwpx or .docx, then upload that copy.',
    );
  }

  if (extension === 'docx') {
    const entries = await readSelectedZipEntries(
      file,
      path => path === 'word/document.xml' || path === 'word/numbering.xml',
    );
    return { type: 'text', text: extractDocx(entries) };
  }

  if (extension === 'pptx') {
    const entries = await readSelectedZipEntries(
      file,
      path =>
        path === 'ppt/presentation.xml' ||
        path === 'ppt/_rels/presentation.xml.rels' ||
        /^ppt\/slides\/[^/]+\.xml$/iu.test(path) ||
        /^ppt\/slides\/_rels\/[^/]+\.xml\.rels$/iu.test(path) ||
        /^ppt\/notesSlides\/notesSlide[^/]+\.xml$/iu.test(path) ||
        /^ppt\/notesSlides\/_rels\/[^/]+\.xml\.rels$/iu.test(path),
    );
    const slides = extractPptx(entries);
    return {
      type: 'presentation',
      slides,
      text: formatPresentationSlides(slides),
    };
  }

  if (extension === 'xlsx') {
    const entries = await readSelectedZipEntries(
      file,
      path =>
        path === 'xl/workbook.xml' ||
        path === 'xl/_rels/workbook.xml.rels' ||
        path === 'xl/sharedStrings.xml' ||
        /^xl\/worksheets\/[^/]+\.xml$/iu.test(path),
    );
    const sheets = extractXlsx(entries);
    return {
      type: 'spreadsheet',
      sheets,
      text: sheets[0].rows.map(row => row.join('\t')).join('\n'),
    };
  }

  if (extension === 'odt') {
    const entries = await readSelectedZipEntries(file, path => path === 'content.xml');
    const xml = entries.get('content.xml');
    if (!xml) throw new Error('No OpenDocument text was found in this file.');
    return { type: 'text', text: extractOpenDocumentText(xml) };
  }

  if (extension === 'hwpx') {
    const entries = await readSelectedZipEntries(file, path =>
      /^contents\/section\d+\.xml$/iu.test(path),
    );
    const sections = [...entries.entries()].sort(([left], [right]) =>
      left.localeCompare(right, undefined, { numeric: true }),
    );
    if (!sections.length) throw new Error('No HWPX document sections were found in this file.');
    const text = sections
      .map(([, xml]) => extractParagraphs(xml, ['p'], ['t']))
      .filter(Boolean)
      .join('\n');
    return { type: 'text', text };
  }

  throw new Error('Choose a DOCX, PPTX, XLSX, ODT, or HWPX file.');
}

/**
 * @param {File} file
 */
export async function extractOfficeText(file) {
  const result = await parseOfficeDocument(file);
  return result.type === 'presentation' ? formatPresentationSlides(result.slides) : result.text;
}
