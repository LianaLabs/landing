function splitMappingEntry(text) {
  let quote = '';
  let escaped = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quote === '"') {
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === '"') quote = '';
      continue;
    }
    if (quote === "'") {
      if (character === "'" && text[index + 1] === "'") index += 1;
      else if (character === "'") quote = '';
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      continue;
    }
    if (character === ':' && (index === text.length - 1 || /\s/u.test(text[index + 1]))) {
      return [text.slice(0, index).trim(), text.slice(index + 1).trim()];
    }
  }
  return null;
}

function stripYamlComment(text) {
  let quote = '';
  let escaped = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quote === '"') {
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === '"') quote = '';
    } else if (quote === "'") {
      if (character === "'" && text[index + 1] === "'") index += 1;
      else if (character === "'") quote = '';
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === '#' && (index === 0 || /\s/u.test(text[index - 1]))) {
      return text.slice(0, index).trimEnd();
    }
  }
  return text.trimEnd();
}

function parseYamlKey(text, lineNumber) {
  if (!text) throw new Error(`Missing a key on line ${lineNumber}.`);
  if (text.startsWith('"')) {
    try {
      const key = JSON.parse(text);
      if (typeof key !== 'string') throw new Error();
      return key;
    } catch {
      throw new Error(`Invalid quoted key on line ${lineNumber}.`);
    }
  }
  if (text.startsWith("'") && text.endsWith("'")) return text.slice(1, -1).replaceAll("''", "'");
  return text;
}

function parseYamlScalar(text, lineNumber) {
  const value = stripYamlComment(text).trim();
  if (!value || value === 'null' || value === '~') return null;
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/u.test(value)) {
    const number = Number(value);
    if (Number.isFinite(number)) return number;
  }
  if (value.startsWith('"')) {
    try {
      return JSON.parse(value);
    } catch {
      throw new Error(`Invalid quoted string on line ${lineNumber}.`);
    }
  }
  if (value.startsWith("'") && value.endsWith("'")) return value.slice(1, -1).replaceAll("''", "'");
  if (value.startsWith('[') || value.startsWith('{')) {
    try {
      return JSON.parse(value);
    } catch {
      throw new Error(
        `Flow collections on line ${lineNumber} must use valid JSON-style quotes and values.`,
      );
    }
  }
  if (/^(?:&|\*|!|<<:)/u.test(value)) {
    throw new Error(`YAML anchors, aliases, and tags are not supported (line ${lineNumber}).`);
  }
  return value;
}

/**
 * Parse the common YAML data subset used by configuration files: mappings,
 * lists, scalar values, comments, and JSON-style flow collections.
 * @param {string} source
 * @returns {unknown}
 */
export function parseYaml(source) {
  /** @type {{ indent: number; text: string; line: number }[]} */
  const lines = [];
  source
    .replace(/\r\n?/gu, '\n')
    .split('\n')
    .forEach((rawLine, index) => {
      if (/^\s*\t/u.test(rawLine))
        throw new Error(`Tabs are not allowed for indentation (line ${index + 1}).`);
      const uncommented = stripYamlComment(rawLine);
      if (!uncommented.trim() || /^\s*(?:---|\.\.\.)\s*$/u.test(uncommented)) return;
      const indent = uncommented.length - uncommented.trimStart().length;
      lines.push({ indent, text: uncommented.trim(), line: index + 1 });
    });
  if (lines.length === 0) return null;
  if (lines[0].indent !== 0) throw new Error(`Unexpected indentation on line ${lines[0].line}.`);

  function parseBlock(start, indent) {
    const first = lines[start];
    if (!first || first.indent !== indent) {
      throw new Error(`Unexpected indentation${first ? ` on line ${first.line}` : ''}.`);
    }
    return first.text === '-' || first.text.startsWith('- ')
      ? parseSequence(start, indent)
      : parseMapping(start, indent, {});
  }

  function parseMappingEntry(target, text, line, nextIndex, indent) {
    const entry = splitMappingEntry(text);
    if (!entry) throw new Error(`Expected "key: value" on line ${line}.`);
    const [keyText, valueText] = entry;
    const key = parseYamlKey(keyText, line);
    if (Object.hasOwn(target, key)) throw new Error(`Duplicate key "${key}" on line ${line}.`);

    if (valueText) {
      target[key] = parseYamlScalar(valueText, line);
      return nextIndex;
    }
    if (nextIndex < lines.length && lines[nextIndex].indent > indent) {
      const [child, afterChild] = parseBlock(nextIndex, lines[nextIndex].indent);
      target[key] = child;
      return afterChild;
    }
    target[key] = null;
    return nextIndex;
  }

  function parseMapping(start, indent, target) {
    let index = start;
    while (index < lines.length && lines[index].indent === indent) {
      const line = lines[index];
      if (line.text === '-' || line.text.startsWith('- ')) break;
      index = parseMappingEntry(target, line.text, line.line, index + 1, indent);
    }
    if (index < lines.length && lines[index].indent > indent) {
      throw new Error(`Unexpected indentation on line ${lines[index].line}.`);
    }
    return [target, index];
  }

  function parseSequence(start, indent) {
    /** @type {unknown[]} */
    const items = [];
    let index = start;
    while (index < lines.length && lines[index].indent === indent) {
      const line = lines[index];
      if (!(line.text === '-' || line.text.startsWith('- '))) break;
      const content = line.text.slice(1).trim();
      index += 1;
      if (!content) {
        if (index < lines.length && lines[index].indent > indent) {
          const [child, afterChild] = parseBlock(index, lines[index].indent);
          items.push(child);
          index = afterChild;
        } else {
          items.push(null);
        }
        continue;
      }

      const mappingEntry = splitMappingEntry(content);
      if (!mappingEntry) {
        items.push(parseYamlScalar(content, line.line));
        if (index < lines.length && lines[index].indent > indent) {
          throw new Error(
            `A scalar list item cannot have nested values (line ${lines[index].line}).`,
          );
        }
        continue;
      }

      const item = {};
      index = parseMappingEntry(item, content, line.line, index, indent + 2);
      if (index < lines.length && lines[index].indent === indent + 2) {
        const [merged, afterSiblingEntries] = parseMapping(index, indent + 2, item);
        items.push(merged);
        index = afterSiblingEntries;
      } else {
        items.push(item);
      }
    }
    if (index < lines.length && lines[index].indent > indent) {
      throw new Error(`Unexpected indentation on line ${lines[index].line}.`);
    }
    return [items, index];
  }

  const [result, next] = parseBlock(0, 0);
  if (next !== lines.length) throw new Error(`Could not parse line ${lines[next].line}.`);
  return result;
}

function yamlScalar(value) {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean' || typeof value === 'number') return String(value);
  if (typeof value !== 'string') return JSON.stringify(value);
  if (
    value === '' ||
    value !== value.trim() ||
    /^(?:null|true|false|~|[-+]?\d+(?:\.\d+)?(?:e[-+]?\d+)?)$/iu.test(value) ||
    /^(?:[-?:,{}#&*!|>'"%@`]|.*:\s|.*\s#)/u.test(value) ||
    value.startsWith('[') ||
    value.startsWith(']') ||
    /[\r\n]/u.test(value)
  ) {
    return JSON.stringify(value);
  }
  return value;
}

/**
 * Serialize JSON-compatible data to readable YAML.
 * @param {unknown} value
 * @returns {string}
 */
export function stringifyYaml(value) {
  function render(current, indent) {
    const pad = ' '.repeat(indent);
    if (current === null || typeof current !== 'object') return `${pad}${yamlScalar(current)}`;
    if (Array.isArray(current)) {
      if (current.length === 0) return `${pad}[]`;
      return current
        .map(item => {
          if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
            const entries = Object.entries(item);
            if (entries.length === 0) return `${pad}- {}`;
            return entries
              .map(([key, child], index) => {
                const prefix = `${pad}${index === 0 ? '- ' : '  '}${yamlScalar(key)}:`;
                if (child !== null && typeof child === 'object' && Object.keys(child).length > 0) {
                  return `${prefix}\n${render(child, indent + 4)}`;
                }
                if (Array.isArray(child) && child.length === 0) return `${prefix} []`;
                if (child && typeof child === 'object' && !Array.isArray(child))
                  return `${prefix} {}`;
                return `${prefix} ${yamlScalar(child)}`;
              })
              .join('\n');
          }
          if (Array.isArray(item) && item.length > 0) return `${pad}-\n${render(item, indent + 2)}`;
          if (Array.isArray(item)) return `${pad}- []`;
          return `${pad}- ${yamlScalar(item)}`;
        })
        .join('\n');
    }
    const entries = Object.entries(current);
    if (entries.length === 0) return `${pad}{}`;
    return entries
      .map(([key, child]) => {
        const prefix = `${pad}${yamlScalar(key)}:`;
        if (child !== null && typeof child === 'object' && Object.keys(child).length > 0) {
          return `${prefix}\n${render(child, indent + 2)}`;
        }
        if (Array.isArray(child) && child.length === 0) return `${prefix} []`;
        if (child && typeof child === 'object' && !Array.isArray(child)) return `${prefix} {}`;
        return `${prefix} ${yamlScalar(child)}`;
      })
      .join('\n');
  }
  return render(value, 0);
}

/**
 * @param {string} source
 * @param {string} delimiter
 * @param {number} maxRecords
 * @returns {string[][]}
 */
function readCsvRows(source, delimiter, maxRecords = Infinity) {
  if (delimiter.length !== 1 || /["\r\n]/u.test(delimiter)) {
    throw new Error('Choose a one-character CSV delimiter.');
  }
  const text = source.replace(/^\uFEFF/u, '');
  if (!text.trim()) return [];
  /** @type {string[][]} */
  const records = [];
  /** @type {string[]} */
  let row = [];
  let field = '';
  let quoted = false;
  let justClosedQuote = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
        justClosedQuote = true;
      } else {
        field += character;
      }
      continue;
    }
    if (character === '"' && field === '' && !justClosedQuote) {
      quoted = true;
    } else if (character === delimiter || character === '\n' || character === '\r') {
      row.push(field);
      field = '';
      justClosedQuote = false;
      if (character !== delimiter) {
        if (character === '\r' && text[index + 1] === '\n') index += 1;
        records.push(row);
        row = [];
        if (records.length >= maxRecords) break;
      }
    } else if (justClosedQuote && !/\s/u.test(character)) {
      throw new Error(`Unexpected character after a quoted value at position ${index + 1}.`);
    } else {
      if (character === '"') throw new Error(`Unexpected quote at position ${index + 1}.`);
      field += character;
    }
  }
  if (quoted) throw new Error('A quoted CSV value is missing its closing quote.');
  if (records.length < maxRecords && (field !== '' || row.length > 0 || justClosedQuote)) {
    row.push(field);
    records.push(row);
  }
  return records;
}

/**
 * Guess a common one-character CSV delimiter from the first 24 records.
 * @param {string} source
 * @returns {string}
 */
export function detectCsvDelimiter(source) {
  /** @type {string[]} */
  const candidates = [',', '\t', ';', '|'];
  let selected = ',';
  let bestScore = 0;
  for (const delimiter of candidates) {
    try {
      const rows = readCsvRows(source, delimiter, 24).filter(row =>
        row.some(cell => cell.trim() !== ''),
      );
      if (rows.length === 0) continue;
      const widths = rows.map(row => row.length);
      const multiColumnRows = widths.filter(width => width > 1).length;
      if (multiColumnRows === 0) continue;
      const averageWidth = widths.reduce((sum, width) => sum + width, 0) / widths.length;
      const mostCommonWidth = Math.max(
        ...[...new Set(widths)].map(width => widths.filter(value => value === width).length),
      );
      const consistency = mostCommonWidth / widths.length;
      const score = multiColumnRows * 10 + averageWidth * 2 + consistency;
      if (score > bestScore) {
        selected = delimiter;
        bestScore = score;
      }
    } catch {
      // A delimiter that does not parse cleanly is not a useful candidate.
    }
  }
  return selected;
}

/**
 * Parse an RFC 4180-style table into records. CSV values remain strings.
 * @param {string} source
 * @param {{ delimiter?: string; hasHeader?: boolean; trimValues?: boolean; removeEmptyRows?: boolean; removeEmptyColumns?: boolean }} [options]
 * @returns {Record<string, string>[]}
 */
export function parseCsv(source, options = {}) {
  const delimiter =
    options.delimiter === 'auto' || options.delimiter === undefined
      ? detectCsvDelimiter(source)
      : options.delimiter;
  let records = readCsvRows(source, delimiter);
  if (options.removeEmptyRows) {
    records = records.filter(row => row.some(cell => cell.trim() !== ''));
  }
  if (records.length === 0) return [];

  const width = Math.max(...records.map(row => row.length));
  const dataStart = options.hasHeader === false ? 0 : 1;
  const columns = Array.from({ length: width }, (_, index) => index).filter(
    column =>
      !options.removeEmptyColumns ||
      records.some((row, rowIndex) => rowIndex >= dataStart && (row[column] ?? '').trim() !== ''),
  );
  records = records.map(row => columns.map(column => row[column] ?? ''));
  const clean = (value, alwaysTrim = false) =>
    alwaysTrim || options.trimValues ? value.trim() : value;
  const hasHeader = options.hasHeader !== false;

  if (!hasHeader) {
    const headers = Array.from({ length: columns.length }, (_, index) => `Column ${index + 1}`);
    return records.map(row =>
      Object.fromEntries(headers.map((header, column) => [header, clean(row[column] ?? '')])),
    );
  }

  const headers = records[0].map(header => clean(header, true));
  if (headers.some(header => !header)) throw new Error('Every CSV column needs a header.');
  if (new Set(headers).size !== headers.length)
    throw new Error('CSV column headers must be unique.');
  return records.slice(1).map((cells, rowIndex) => {
    if (cells.length > headers.length) {
      throw new Error(`Row ${rowIndex + 2} has more values than the header row.`);
    }
    return Object.fromEntries(
      headers.map((header, column) => [header, clean(cells[column] ?? '')]),
    );
  });
}

/**
 * @param {unknown} value
 * @param {string} delimiter
 * @param {boolean} protectFormulas
 */
function csvCell(value, delimiter, protectFormulas) {
  let text =
    value !== null && typeof value === 'object'
      ? JSON.stringify(value)
      : value === null || value === undefined
        ? ''
        : String(value);
  if (protectFormulas && typeof value === 'string') {
    const leadingTrimmed = text.replace(/^[\t\r\n ]+/u, '');
    const numericNegative = /^-\d+(?:\.\d+)?(?:e[+-]?\d+)?$/iu.test(leadingTrimmed);
    if (/^[\t\r\n ]*[=+@]/u.test(text) || (leadingTrimmed.startsWith('-') && !numericNegative)) {
      text = `'${text}`;
    }
  }
  return text.includes(delimiter) || /[",\r\n]/u.test(text)
    ? `"${text.replaceAll('"', '""')}"`
    : text;
}

/**
 * Serialize an array of records or rows to CSV with a header row.
 * @param {unknown} value
 * @param {{ delimiter?: string; protectFormulas?: boolean }} [options]
 * @returns {string}
 */
export function stringifyCsv(value, options = {}) {
  if (!Array.isArray(value)) {
    throw new Error('JSON or YAML must contain an array of records to convert to CSV.');
  }
  if (value.length === 0) return '';
  const delimiter = options.delimiter ?? ',';
  const protectFormulas = options.protectFormulas !== false;
  if (delimiter.length !== 1 || /["\r\n]/u.test(delimiter)) {
    throw new Error('Choose a one-character CSV delimiter.');
  }
  if (value.every(row => row && typeof row === 'object' && !Array.isArray(row))) {
    const headers = [...new Set(value.flatMap(row => Object.keys(row)))];
    if (headers.length === 0) throw new Error('Records need at least one field to convert to CSV.');
    return [
      headers.map(header => csvCell(header, delimiter, protectFormulas)).join(delimiter),
      ...value.map(row =>
        headers.map(header => csvCell(row[header], delimiter, protectFormulas)).join(delimiter),
      ),
    ].join('\r\n');
  }
  if (value.every(row => Array.isArray(row))) {
    const width = Math.max(0, ...value.map(row => row.length));
    if (width === 0) return '';
    const headers = Array.from({ length: width }, (_, index) => `Column ${index + 1}`);
    return [
      headers.map(header => csvCell(header, delimiter, protectFormulas)).join(delimiter),
      ...value.map(row =>
        headers.map((_, index) => csvCell(row[index], delimiter, protectFormulas)).join(delimiter),
      ),
    ].join('\r\n');
  }
  throw new Error('Use an array of objects or an array of rows to convert to CSV.');
}

/**
 * Convert text between JSON, CSV, and the supported YAML data subset.
 * @param {string} source
 * @param {'json'|'csv'|'yaml'} inputFormat
 * @param {'json'|'csv'|'yaml'} outputFormat
 * @param {{ delimiter?: string; hasHeader?: boolean; trimValues?: boolean; removeEmptyRows?: boolean; removeEmptyColumns?: boolean; protectFormulas?: boolean }} [options]
 * @returns {string}
 */
export function convertText(source, inputFormat, outputFormat, options = {}) {
  const inputDelimiter =
    inputFormat === 'csv'
      ? options.delimiter === undefined || options.delimiter === 'auto'
        ? detectCsvDelimiter(source)
        : options.delimiter
      : ',';
  let value;
  if (inputFormat === 'json') value = JSON.parse(source);
  else if (inputFormat === 'csv')
    value = parseCsv(source, { ...options, delimiter: inputDelimiter });
  else value = parseYaml(source);

  if (outputFormat === 'json') return JSON.stringify(value, null, 2);
  if (outputFormat === 'csv') {
    const delimiter = inputFormat === 'csv' ? inputDelimiter : options.delimiter || ',';
    return stringifyCsv(value, { delimiter, protectFormulas: options.protectFormulas });
  }
  return stringifyYaml(value);
}
