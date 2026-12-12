import assert from 'node:assert/strict';
import { File } from 'node:buffer';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { deflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import bwipjs from 'bwip-js';
import { loadPyodide } from 'pyodide';
import { decodeBase64, encodeBase64, transformUrl } from '../tools/shared/text-codecs.js';
import {
  convertText,
  detectCsvDelimiter,
  parseCsv,
  stringifyCsv,
} from '../tools/shared/format-convert.js';
import { encodeQr } from '../tools/shared/qr.js';
import {
  extractOfficeText,
  formatPresentationSlides,
  formatSpreadsheetRows,
  parseOfficeDocument,
  readSelectedZipEntries,
} from '../tools/shared/office-extract.js';
import { regexWorkerSource } from '../tools/shared/regex-worker-source.js';
import { dateToTimestamp, timestampToDate } from '../tools/shared/timestamp.js';
import { diffLines } from '../tools/shared/text-diff.js';
import { estimateTokens } from '../tools/shared/token-estimate.js';
import { createUuid } from '../tools/shared/uuid.js';
import { siteFooter } from './site-footer.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function decodeXmlEntities(text) {
  return text.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/giu, (_, entity) => {
    if (entity[0] === '#') {
      const codePoint =
        entity[1]?.toLowerCase() === 'x'
          ? Number.parseInt(entity.slice(2), 16)
          : Number.parseInt(entity.slice(1), 10);
      return String.fromCodePoint(codePoint);
    }
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[entity] ?? _;
  });
}

class TestXmlText {
  nodeType = 3;
  nodeValue;

  constructor(value) {
    this.nodeValue = decodeXmlEntities(value);
  }

  get textContent() {
    return this.nodeValue;
  }
}

class TestXmlElement {
  nodeType = 1;
  children = [];
  childNodes = [];
  attributes;
  localName;
  qualifiedName;

  constructor(name, attributes) {
    this.qualifiedName = name;
    this.localName = name.split(':').at(-1);
    this.attributes = Object.entries(attributes).map(([key, value]) => ({
      name: key,
      localName: key.split(':').at(-1),
      value: decodeXmlEntities(value),
    }));
  }

  appendChild(child) {
    this.childNodes.push(child);
    if (child.nodeType === 1) this.children.push(child);
  }

  getAttribute(name) {
    return this.attributes.find(attribute => attribute.name === name)?.value ?? null;
  }

  get textContent() {
    return this.childNodes.map(child => child.textContent ?? '').join('');
  }

  getElementsByTagName(name) {
    const matches = [];
    const visit = element => {
      for (const child of element.children) {
        if (name === '*' || child.localName === name) matches.push(child);
        visit(child);
      }
    };
    visit(this);
    return matches;
  }
}

class TestXmlDocument {
  documentElement;

  constructor(root) {
    this.documentElement = root;
  }

  getElementsByTagName(name) {
    if (name === '*' || this.documentElement.localName === name) {
      return [this.documentElement, ...this.documentElement.getElementsByTagName(name)];
    }
    return this.documentElement.getElementsByTagName(name);
  }
}

class TestDOMParser {
  parseFromString(source) {
    const tokens =
      source.match(
        /<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\/[^>]+>|<[^>]+>|[^<]+/gu,
      ) ?? [];
    const stack = [];
    let root = null;
    for (const token of tokens) {
      if (token.startsWith('<?') || token.startsWith('<!--')) continue;
      if (token.startsWith('<![CDATA[')) {
        stack.at(-1)?.appendChild(new TestXmlText(token.slice(9, -3)));
        continue;
      }
      if (token.startsWith('</')) {
        const closingName = token.match(/^<\/\s*([^\s>]+)/u)?.[1];
        if (!closingName || stack.at(-1)?.qualifiedName !== closingName) {
          return new TestXmlDocument(new TestXmlElement('parsererror', {}));
        }
        stack.pop();
        continue;
      }
      if (token.startsWith('<')) {
        const opening = token.match(/^<([^\s/>]+)([\s\S]*?)\/?>$/u);
        if (!opening) return new TestXmlDocument(new TestXmlElement('parsererror', {}));
        const [, name, attributeSource] = opening;
        const attributes = {};
        for (const match of attributeSource.matchAll(/([^\s=]+)\s*=\s*("[^"]*"|'[^']*')/gu)) {
          attributes[match[1]] = match[2].slice(1, -1);
        }
        const element = new TestXmlElement(name, attributes);
        if (stack.length) stack.at(-1).appendChild(element);
        else if (root) return new TestXmlDocument(new TestXmlElement('parsererror', {}));
        else root = element;
        if (!/\/\s*>$/u.test(token)) stack.push(element);
        continue;
      }
      if (stack.length) stack.at(-1).appendChild(new TestXmlText(token));
    }
    if (!root || stack.length) return new TestXmlDocument(new TestXmlElement('parsererror', {}));
    return new TestXmlDocument(root);
  }
}

globalThis.DOMParser = TestDOMParser;

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeZip(entries, { encrypted = false, corruptCrc = false } = {}) {
  const localParts = [];
  const centralParts = [];
  let localOffset = 0;
  for (const [name, value] of Object.entries(entries)) {
    const nameBytes = Buffer.from(name);
    const data = Buffer.from(value);
    const compressed = deflateRawSync(data);
    const checksum = (crc32(data) ^ (corruptCrc ? 1 : 0)) >>> 0;
    const flags = encrypted ? 1 : 0;
    const local = Buffer.alloc(30 + nameBytes.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(flags, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    nameBytes.copy(local, 30);

    const central = Buffer.alloc(46 + nameBytes.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(flags, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(localOffset, 42);
    nameBytes.copy(central, 46);

    localParts.push(local, compressed);
    centralParts.push(central);
    localOffset += local.length + compressed.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(entries).length, 8);
  end.writeUInt16LE(Object.keys(entries).length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(localOffset, 16);
  return Buffer.concat([...localParts, centralDirectory, end]);
}

function loadSandboxInlineScript(source) {
  const start = source.indexOf('const sandboxDocument = ') + 'const sandboxDocument = '.length;
  const end = source.indexOf('`;\n\nlet ready', start) + 1;
  assert.ok(start > 0 && end > start, 'sandbox document template exists');
  const html = new Function(`return ${source.slice(start, end)}`)();
  const script = html.match(/<script>([\s\S]*?)<\/script>/u)?.[1];
  assert.ok(script, 'sandbox inline script exists');
  new vm.Script(script, { filename: 'sandbox-inline.js' });
  return script;
}

async function loadPythonWorkerSource(source) {
  const marker = 'const sandboxDocument = ';
  const start = source.indexOf(marker) + marker.length;
  const end = source.indexOf('`;\n\nlet ready', start) + 1;
  assert.ok(start > marker.length && end > start, 'Python sandbox document template exists');
  const html = new Function('runtimeBases', `return ${source.slice(start, end)}`)([
    'https://example.test/vendor/pyodide/',
    'https://example.test/node_modules/pyodide/',
  ]);
  const script = html.match(/<script>([\s\S]*?)<\/script>/u)?.[1];
  assert.ok(script, 'Python sandbox inline script exists');
  new vm.Script(script, { filename: 'python-sandbox-inline.js' });

  let workerBlob;
  class TestURL extends URL {
    static createObjectURL(blob) {
      workerBlob = blob;
      return 'blob:python-worker';
    }

    static revokeObjectURL() {}
  }
  class CaptureWorker {
    constructor(url, options) {
      assert.equal(url, 'blob:python-worker');
      assert.equal(options.type, 'module');
    }
  }
  vm.runInNewContext(
    script,
    {
      Blob,
      URL: TestURL,
      Worker: CaptureWorker,
      parent: { postMessage() {} },
      window: { addEventListener() {} },
    },
    { timeout: 1000 },
  );
  assert.ok(workerBlob, 'Python sandbox creates its module worker');
  return workerBlob.text();
}

assert.equal(decodeBase64(encodeBase64('Hello, 세계 🌱')), 'Hello, 세계 🌱');
assert.equal(transformUrl('tea & café', 'decode'), 'tea & café');
assert.equal(transformUrl('tea & café', 'encode'), 'tea%20%26%20caf%C3%A9');
assert.throws(() => decodeBase64('%%%'), /valid Base64/u);
assert.throws(() => transformUrl('%Q0', 'decode'), /invalid percent/u);

assert.equal(detectCsvDelimiter('name\tvalue\nAda\t36'), '\t');
assert.deepEqual(
  parseCsv('\uFEFFname; amount ; empty\r\n Ada ;"hello;there";\r\n\r\nBob;4;\r\n', {
    delimiter: 'auto',
    trimValues: true,
    removeEmptyRows: true,
    removeEmptyColumns: true,
  }),
  [
    { name: 'Ada', amount: 'hello;there' },
    { name: 'Bob', amount: '4' },
  ],
);
assert.equal(
  convertText('name,value\nAda,=1+1', 'csv', 'csv', {
    delimiter: 'auto',
    hasHeader: true,
    trimValues: true,
    removeEmptyRows: true,
    protectFormulas: true,
  }),
  "name,value\r\nAda,'=1+1",
);
assert.equal(stringifyCsv([{ amount: -12 }]), 'amount\r\n-12');
assert.throws(() => parseCsv('name,value\nAda,"unfinished'), /missing its closing quote/u);

const standardQr = encodeQr('https://example.com');
assert.equal(standardQr.length, standardQr[0].length);
assert.ok(standardQr.every(row => row.length === standardQr.length));
assert.throws(() => encodeQr('🌱'.repeat(27)), /106 UTF-8 bytes/u);

for (const [bcid, text] of [
  ['microqrcode', 'short'],
  ['code128', 'Liana 123'],
  ['code39', 'ABC-123'],
  ['ean13', '400638133393'],
  ['ean8', '9638507'],
  ['upca', '03600029145'],
]) {
  assert.match(
    bwipjs.toSVG({
      bcid,
      text,
      scale: 2,
      includetext: bcid !== 'microqrcode',
      barcolor: '23382e',
      backgroundcolor: 'fffdf7',
    }),
    /^<svg/u,
  );
  const png = await bwipjs.toBuffer({
    bcid,
    text,
    scale: bcid === 'microqrcode' ? 10 : 4,
    padding: bcid === 'microqrcode' ? 4 : 8,
    barcolor: '23382e',
    backgroundcolor: 'fffdf7',
    includetext: bcid !== 'microqrcode',
    textxalign: 'center',
  });
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
}
assert.throws(() => bwipjs.toSVG({ bcid: 'ean13', text: '4006381333932' }), /badCheckDigit/u);
assert.match(
  bwipjs.toSVG({
    bcid: 'microqrcode',
    text: 'short',
    barcolor: '23382e',
    backgroundcolor: 'fffdf7',
  }),
  /23382e/u,
);

const pythonRuntime = await loadPyodide();
const pythonStdout = [];
pythonRuntime.setStdout({ batched: text => pythonStdout.push(text) });
assert.equal(await pythonRuntime.runPythonAsync('print("local Python")\n6 * 7'), 42);
assert.ok(pythonStdout.join('').includes('local Python'));

const uuids = Array.from({ length: 100 }, () => createUuid());
assert.equal(new Set(uuids).size, uuids.length);
assert.ok(
  uuids.every(uuid =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u.test(uuid),
  ),
);

assert.deepEqual(timestampToDate('1735689600'), {
  iso: '2025-01-01T00:00:00.000Z',
  milliseconds: 1735689600000,
  seconds: 1735689600,
});
assert.equal(dateToTimestamp('2025-01-01T00:00:00Z').seconds, 1735689600);
assert.throws(() => timestampToDate('not a timestamp'), /Unix timestamp/u);

assert.deepEqual(diffLines('one\nold\nthree', 'one\nnew\nthree'), {
  lines: [
    { type: 'same', text: 'one' },
    { type: 'removed', text: 'old' },
    { type: 'added', text: 'new' },
    { type: 'same', text: 'three' },
  ],
  added: 1,
  removed: 1,
});
assert.equal(estimateTokens('').estimatedTokens, 0);
assert.ok(estimateTokens('안녕하세요. Hello!').estimatedTokens > 0);

const regexMessages = [];
const regexContext = { self: { postMessage: message => regexMessages.push(message) } };
vm.runInNewContext(regexWorkerSource(), regexContext, { timeout: 1000 });
regexContext.self.onmessage({
  data: { pattern: String.raw`\btool\b`, flags: 'i', text: 'tool toolkit TOOL' },
});
assert.deepEqual(JSON.parse(JSON.stringify(regexMessages.at(-1))), {
  matches: [
    { text: 'tool', index: 0, groups: [] },
    { text: 'TOOL', index: 13, groups: [] },
  ],
  truncated: false,
});

const sampleXml = '<document><p>Local <b>document</b> text</p></document>';
const zipBytes = makeZip({
  'word/document.xml': sampleXml,
  'unrelated/media.bin': 'ignored',
});
const selectedEntries = await readSelectedZipEntries(
  new File([zipBytes], 'sample.docx'),
  entry => entry === 'word/document.xml',
);
assert.equal(selectedEntries.get('word/document.xml'), sampleXml);
await assert.rejects(
  readSelectedZipEntries(
    new File([makeZip({ 'word/document.xml': sampleXml }, { encrypted: true })], 'locked.docx'),
    () => true,
  ),
  /Password-protected/u,
);
await assert.rejects(
  readSelectedZipEntries(
    new File([makeZip({ 'word/document.xml': sampleXml }, { corruptCrc: true })], 'corrupt.docx'),
    () => true,
  ),
  /integrity check/u,
);
await assert.rejects(
  extractOfficeText(new File([], 'legacy.hwp')),
  /save a copy as \.hwpx or \.docx/u,
);

const docxDocument = `<?xml version="1.0"?>
  <w:document xmlns:w="urn:word"><w:body>
    <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Project summary</w:t></w:r></w:p>
    <w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="4"/></w:numPr></w:pPr><w:r><w:t>First action</w:t></w:r></w:p>
    <w:tbl><w:tr><w:tc><w:p><w:r><w:t>Task</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Owner</w:t></w:r></w:p></w:tc></w:tr>
      <w:tr><w:tc><w:p><w:r><w:t>Review</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Ada</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
  </w:body></w:document>`;
const docxNumbering = `<w:numbering xmlns:w="urn:word">
  <w:abstractNum w:abstractNumId="2"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/></w:lvl></w:abstractNum>
  <w:num w:numId="4"><w:abstractNumId w:val="2"/></w:num>
</w:numbering>`;
const docxResult = await parseOfficeDocument(
  new File(
    [makeZip({ 'word/document.xml': docxDocument, 'word/numbering.xml': docxNumbering })],
    'structured.docx',
  ),
);
assert.equal(docxResult.type, 'text');
assert.match(docxResult.text, /# Project summary/u);
assert.match(docxResult.text, /• First action/u);
assert.match(docxResult.text, /\| Task \| Owner \|\n\| --- \| --- \|\n\| Review \| Ada \|/u);

const xlsxResult = await parseOfficeDocument(
  new File(
    [
      makeZip({
        'xl/workbook.xml': `<workbook xmlns:r="urn:relationships"><sheets>
          <sheet name="Sales &amp; returns" sheetId="1" r:id="rId2"/>
          <sheet name="Archive" sheetId="2" r:id="rId1"/>
        </sheets></workbook>`,
        'xl/_rels/workbook.xml.rels': `<Relationships>
          <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
          <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
        </Relationships>`,
        'xl/sharedStrings.xml': `<sst><si><t>Product</t></si><si><t>Pen</t></si></sst>`,
        'xl/worksheets/sheet1.xml': `<worksheet><sheetData>
          <row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>Price</t></is></c></row>
          <row r="2"><c r="A2" t="s"><v>1</v></c><c r="C2"><v>2.5</v></c></row>
        </sheetData></worksheet>`,
        'xl/worksheets/sheet2.xml': `<worksheet><sheetData>
          <row r="1"><c r="B1" t="inlineStr"><is><t>Old values</t></is></c></row>
        </sheetData></worksheet>`,
      }),
    ],
    'sales.xlsx',
  ),
);
assert.equal(xlsxResult.type, 'spreadsheet');
assert.deepEqual(
  xlsxResult.sheets.map(sheet => sheet.name),
  ['Sales & returns', 'Archive'],
);
assert.deepEqual(xlsxResult.sheets[0].rows, [
  ['Product', '', 'Price'],
  ['Pen', '', '2.5'],
]);
assert.equal(formatSpreadsheetRows(xlsxResult.sheets[0].rows, 'csv'), 'Product,,Price\r\nPen,,2.5');
assert.deepEqual(JSON.parse(formatSpreadsheetRows(xlsxResult.sheets[0].rows, 'json')), [
  ['Product', '', 'Price'],
  ['Pen', '', '2.5'],
]);
assert.equal(formatSpreadsheetRows([['=1+1', '-12', '-cmd']], 'csv'), "'=1+1,-12,'-cmd");

const pptxResult = await parseOfficeDocument(
  new File(
    [
      makeZip({
        'ppt/presentation.xml': `<p:presentation xmlns:r="urn:relationships"><p:sldIdLst>
          <p:sldId id="258" r:id="rId1"/><p:sldId id="257" r:id="rId2"/>
        </p:sldIdLst></p:presentation>`,
        'ppt/_rels/presentation.xml.rels': `<Relationships>
          <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide2.xml"/>
          <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
        </Relationships>`,
        'ppt/slides/slide1.xml': `<p:sld><p:sp><p:txBody><a:p><a:r><a:t>Stored first</a:t></a:r></a:p></p:txBody></p:sp></p:sld>`,
        'ppt/slides/slide2.xml': `<p:sld><p:sp><p:txBody><a:p><a:r><a:t>Presented first</a:t></a:r></a:p></p:txBody></p:sp></p:sld>`,
        'ppt/notesSlides/notesSlide1.xml': `<p:notes>
          <p:sp><p:nvSpPr><p:nvPr><p:ph type="sldNum"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>8</a:t></a:r></a:p></p:txBody></p:sp>
          <p:sp><p:nvSpPr><p:nvPr><p:ph type="body"/></p:nvPr></p:nvSpPr><p:txBody>
            <a:p/><a:p><a:r><a:t>Presenter note</a:t></a:r></a:p>
          </p:txBody></p:sp>
        </p:notes>`,
        'ppt/notesSlides/_rels/notesSlide1.xml.rels': `<Relationships>
          <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="../slides/slide2.xml"/>
        </Relationships>`,
      }),
    ],
    'ordered.pptx',
  ),
);
assert.equal(pptxResult.type, 'presentation');
assert.deepEqual(pptxResult.slides, [
  { text: 'Presented first', notes: 'Presenter note' },
  { text: 'Stored first', notes: '' },
]);
assert.match(pptxResult.text, /Slide 1\nPresented first\nSpeaker notes:\nPresenter note/u);
assert.equal(
  formatPresentationSlides(pptxResult.slides, false),
  'Slide 1\nPresented first\n\nSlide 2\nStored first',
);

const hwpxResult = await parseOfficeDocument(
  new File(
    [
      makeZip({
        'contents/section0.xml': `<section><p><run><t>HWPX text</t></run></p></section>`,
      }),
    ],
    'sample.hwpx',
  ),
);
assert.equal(hwpxResult.text, 'HWPX text');

const sandboxSource = await readFile(
  path.join(root, 'tools/features/javascript-playground.js'),
  'utf8',
);
const sandboxInline = loadSandboxInlineScript(sandboxSource);
const listeners = new Map();
const fakeParent = { postMessage() {} };
let workerBlob;
class CaptureWorker {
  constructor() {}
  postMessage() {}
  terminate() {}
}
const fakeUrl = {
  createObjectURL(blob) {
    workerBlob = blob;
    return 'blob:worker';
  },
  revokeObjectURL() {},
};
vm.runInNewContext(sandboxInline, {
  Blob,
  URL: fakeUrl,
  Worker: CaptureWorker,
  parent: fakeParent,
  window: { addEventListener: (type, callback) => listeners.set(type, callback) },
});
listeners.get('message')({
  source: fakeParent,
  data: { type: 'run', runId: 1, code: 'console.log("ready"); return 42;' },
});
assert.ok(workerBlob, 'sandbox creates a worker blob');
const workerSource = await workerBlob.text();
const workerMessages = [];
const workerContext = { self: { postMessage: message => workerMessages.push(message) } };
vm.runInNewContext(workerSource, workerContext, { timeout: 1000 });
await workerContext.self.onmessage({
  data: { code: 'console.log("ready"); return 42;' },
});
assert.deepEqual(JSON.parse(JSON.stringify(workerMessages)), [
  { kind: 'log', text: 'ready' },
  { kind: 'result', text: '42' },
  { kind: 'done' },
]);

const pythonFeature = await readFile(
  path.join(root, 'tools/features/python-playground.js'),
  'utf8',
);
const pythonWorkerSource = await loadPythonWorkerSource(pythonFeature);
new vm.Script(`(async function() {\n${await pythonWorkerSource}\n})`, {
  filename: 'python-playground-worker.mjs',
});
assert.match(pythonWorkerSource, /resource\?\.url \|\| resource\?\.href/u);
assert.match(pythonFeature, /connect-src 'self'/u);

const catalog = JSON.parse(await readFile(path.join(root, 'tools/catalog.json'), 'utf8'));
assert.equal(catalog.length, 16);
assert.equal(new Set(catalog.map(tool => tool.id)).size, catalog.length);
const catalogSource = await readFile(path.join(root, 'tools/shared/catalog.js'), 'utf8');
const spotlightIds = [...catalogSource.matchAll(/\bid: '([^']+)'/gu)].map(match => match[1]);
assert.deepEqual(
  spotlightIds.sort(),
  catalog.map(tool => tool.id).sort(),
  'every catalog tool has a randomized hero spotlight sample',
);
for (const tool of catalog) {
  const page = path.join(root, 'tools', tool.id, 'index.html');
  await readFile(page);
  await readFile(path.join(root, 'tools/features', `${tool.id}.js`));
}

const sitemap = await readFile(path.join(root, 'dist/sitemap.xml'), 'utf8');
for (const asset of [
  'pyodide.mjs',
  'pyodide.asm.js',
  'pyodide.asm.wasm',
  'python_stdlib.zip',
  'pyodide-lock.json',
  'pyodide.LICENSE',
]) {
  await readFile(path.join(root, 'dist/vendor/pyodide', asset));
}
await readFile(path.join(root, 'dist/vendor/bwip-js.min.js'));
await readFile(path.join(root, 'dist/vendor/bwip-js.LICENSE'));
const feed = await readFile(path.join(root, 'dist/feed.xml'), 'utf8');
const blogIndex = await readFile(path.join(root, 'blog/index.html'), 'utf8');
const posts = JSON.parse(await readFile(path.join(root, 'blog/posts.json'), 'utf8'));
assert.equal((sitemap.match(/<loc>/gu) ?? []).length, 7 + catalog.length + posts.length);
assert.match(sitemap, /\/legal\//u);
assert.match(sitemap, /\/blog\/author\/boyd\//u);
assert.doesNotMatch(sitemap, /\/blog\/authors\/boyd\//u);
assert.equal((feed.match(/<item>/gu) ?? []).length, posts.length);
assert.equal((blogIndex.match(/class="blog-card-link"/gu) ?? []).length, posts.length);
assert.equal((blogIndex.match(/data-blog-list-views/gu) ?? []).length, posts.length);
assert.match(blogIndex, /\/blog\/list-views\.js/u);
assert.doesNotMatch(blogIndex, /\/blog\/authors\/boyd\//u);
assert.equal(
  (blogIndex.match(/class="blog-author-link" href="\/blog\/author\/boyd\/"/gu) ?? []).length,
  posts.length,
);
assert.match(feed, /<dc:creator>Boyd<\/dc:creator>/u);
const boydProfile = await readFile(path.join(root, 'dist/blog/author/boyd/index.html'), 'utf8');
assert.match(boydProfile, /<meta name="author" content="Boyd"/u);
assert.match(boydProfile, /\/blog\/author\/boyd\//u);
assert.doesNotMatch(boydProfile, /\/blog\/authors\/boyd\//u);
assert.match(boydProfile, /"@type":\s*"ProfilePage"/u);
assert.match(boydProfile, /"name":\s*"Boyd"/u);
for (const post of posts) {
  assert.equal(post.author, 'Boyd');
  assert.ok(post.image, `${post.slug} has an article image`);
  assert.ok(post.imageAlt, `${post.slug} has descriptive image text`);
  await readFile(path.join(root, 'dist', post.image.slice(1)));
  const page = await readFile(path.join(root, 'dist/blog', post.slug, 'index.html'), 'utf8');
  assert.match(page, /<meta name="author" content="Boyd"/u);
  assert.match(
    page,
    /"author":\s*\{\s*"@type":\s*"Person",\s*"name":\s*"Boyd",\s*"url":\s*"https:\/\/[^"]+\/blog\/author\/boyd\/"\s*\}/u,
  );
  assert.match(page, /class="blog-author-link" href="\/blog\/author\/boyd\/"/u);
  assert.ok(blogIndex.includes(`data-blog-slug="${post.slug}"`));
  assert.ok(page.includes(`data-blog-slug="${post.slug}"`));
  assert.ok(blogIndex.includes(post.image), `${post.slug} image appears on the blog index`);
  assert.ok(blogIndex.includes(post.imageAlt), `${post.slug} image has alt text on the blog index`);
  assert.ok(page.includes(post.image), `${post.slug} image appears on its article page`);
  assert.ok(page.includes(post.imageAlt), `${post.slug} image has alt text on its article page`);
  assert.match(page, /data-blog-views[^>]*>- views<\/span>/u);
}
const requestBoardPage = await readFile(path.join(root, 'dist/tools/requests/index.html'), 'utf8');
assert.match(
  requestBoardPage,
  /<section class="tool-hero"[^>]*>[\s\S]*?<h1 id="page-title">Browser tool requests<\/h1>[\s\S]*?<form class="inquiry-form" id="request-form"[^>]*>/u,
  'the request-board page opens with a simple tool-hero intro followed by the form',
);
assert.doesNotMatch(
  requestBoardPage,
  /request-hero-visual|request-window-|request-form-visual|request-board-visual/u,
);
assert.match(requestBoardPage, /id="request-form"/u);
assert.match(requestBoardPage, /name="authorEmail"[\s\S]*type="email"/u);
assert.match(requestBoardPage, /name="publicPostConsent"\s+type="checkbox"\s+required/u);
assert.match(requestBoardPage, /name="emailConsent"\s+type="checkbox"\s+required/u);
assert.match(requestBoardPage, /name="internationalTransferConsent"\s+type="checkbox"\s+required/u);
assert.match(requestBoardPage, /id="reply-form"/u);
// The shared footer is a single-source component (scripts/site-footer.mjs):
// every built page must render exactly the canonical variant for its path.
async function collectDistHtml(dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await collectDistHtml(fullPath)));
    else if (entry.name.endsWith('.html')) found.push(fullPath);
  }
  return found;
}
const normalizeFooter = html => html.replace(/\s+/gu, ' ').trim();
for (const file of await collectDistHtml(path.join(root, 'dist'))) {
  const html = await readFile(file, 'utf8');
  assert.doesNotMatch(
    html,
    /<!--\s*site-footer/u,
    `${path.relative(root, file)}: unexpanded footer placeholder`,
  );
  const match = html.match(/<footer class="footer closing site-footer"[\s\S]*?<\/footer>/u);
  if (!match) continue;
  const relative = path.relative(path.join(root, 'dist'), file);
  const variant =
    relative === path.join('contact', 'index.html')
      ? 'contact'
      : relative === path.join('legal', 'index.html')
        ? 'legal'
        : relative.startsWith(`blog${path.sep}`)
          ? 'blog'
          : 'default';
  // generate-seo injects the legal nav link into dist footers (legal variant already has it).
  const actual =
    variant === 'legal'
      ? match[0]
      : match[0].replace('<a href="/legal/">Terms &amp; Privacy</a>', '');
  assert.equal(
    normalizeFooter(actual),
    normalizeFooter(siteFooter(variant)),
    `footer on ${relative} must match the common component (${variant})`,
  );
}
assert.match(requestBoardPage, /request-board\.js/u);
const requestBoardFeature = await readFile(
  path.join(root, 'tools/features/request-board.js'),
  'utf8',
);
assert.match(requestBoardFeature, /callSupabaseFunction\('public-content'/u);
assert.doesNotMatch(requestBoardFeature, /\.innerHTML\s*=/u);
const publicContentFunction = await readFile(
  path.join(root, 'supabase/functions/public-content/index.ts'),
  'utf8',
);
const publicContentMigration = await readFile(
  path.join(root, 'supabase/migrations/20261211000000_public_content.sql'),
  'utf8',
);
const privacyRetentionMigration = await readFile(
  path.join(root, 'supabase/migrations/20261211020000_privacy_consent_and_retention.sql'),
  'utf8',
);
const blogViewCountsMigration = await readFile(
  path.join(root, 'supabase/migrations/20261211010000_blog_view_counts.sql'),
  'utf8',
);
const publicSupabaseClient = await readFile(path.join(root, 'supabase-client.js'), 'utf8');
const publicCache = await readFile(path.join(root, 'public-cache.js'), 'utf8');
assert.deepEqual(
  [...publicContentFunction.matchAll(/'([a-z0-9]+(?:-[a-z0-9]+)*)',/gu)]
    .map(match => match[1])
    .slice(0, posts.length),
  posts.map(post => post.slug),
  'public view-count allowlist matches published blog posts',
);
for (const table of [
  'tool_requests',
  'tool_request_replies',
  'blog_post_views',
  'public_action_events',
]) {
  assert.ok(
    publicContentMigration.includes(`alter table public.${table} enable row level security;`),
    `${table} enables row-level security`,
  );
}
assert.match(publicContentMigration, /from public, anon, authenticated;/u);
assert.match(publicContentMigration, /to service_role;/u);
for (const action of [
  'board_list',
  'board_thread',
  'blog_views',
  'create_request',
  'create_reply',
  'blog_view',
]) {
  assert.ok(publicContentFunction.includes(action), `public-content handles ${action}`);
}
assert.match(publicContentFunction, /get_blog_post_view_counts/u);
assert.match(publicContentFunction, /Cache-Control.*max-age=30/u);
assert.match(publicContentFunction, /validEmail/u);
assert.match(publicContentFunction, /payload\.publicPostConsent !== true/u);
assert.match(publicContentFunction, /p_public_post_consent: payload\.publicPostConsent/u);
assert.match(publicContentFunction, /p_international_transfer_consent/u);
assert.doesNotMatch(
  publicContentFunction,
  /select:\s*['"][^'"]*author_email/u,
  'public request reads do not select submitter email',
);
assert.doesNotMatch(
  publicContentFunction,
  /createdRequest\.author_email/u,
  'public request creation response does not return submitter email',
);
const requestInsert = privacyRetentionMigration.match(
  /insert into public\.tool_requests \(([\s\S]*?)\)\s*values \(([\s\S]*?)\)\s*returning/u,
);
assert.ok(requestInsert, 'privacy migration inserts private request contact data');
assert.equal(requestInsert[1].split(',').length, requestInsert[2].split(',').length);
const expectedRequestRpcTypes = [
  'text',
  'text',
  'text',
  'text',
  'text',
  'boolean',
  'boolean',
  'boolean',
  'boolean',
  'text',
];
for (const statement of [
  /create or replace function public\.create_tool_request\(([\s\S]*?)\)\s*returns/iu,
  /revoke all on function public\.create_tool_request\(([\s\S]*?)\)\s*from/iu,
  /grant execute on function public\.create_tool_request\(([\s\S]*?)\)\s*to/iu,
]) {
  const parameters = privacyRetentionMigration.match(statement)?.[1];
  assert.ok(parameters, 'request RPC declaration and permissions use explicit signatures');
  const types = parameters.split(',').map(parameter => parameter.trim().split(/\s+/u).at(-1));
  assert.deepEqual(types, expectedRequestRpcTypes);
}
assert.match(privacyRetentionMigration, /author_email\s*=\s*null/u);
assert.match(privacyRetentionMigration, /cron\.schedule/u);
assert.match(privacyRetentionMigration, /privacy_consent_at/u);
for (const language of ['en', 'ko', 'zh']) {
  const policy = JSON.parse(
    await readFile(path.join(root, 'legal/policies', `${language}.json`), 'utf8'),
  );
  assert.equal(policy.terms.sections.length > 0, true);
  assert.equal(policy.privacy.sections.length > 0, true);
  await readFile(path.join(root, 'dist/legal/policies', `${language}.json`));
}
const legalPage = await readFile(path.join(root, 'dist/legal/index.html'), 'utf8');
assert.match(legalPage, /legal\/legal\.js/u);
assert.match(legalPage, /href="\/contact\/">boyd@lianalabs\.org/u);
assert.doesNotMatch(legalPage, /mailto:/u);
const contactPage = await readFile(path.join(root, 'contact/index.html'), 'utf8');
assert.match(contactPage, /name="privacyConsent" type="checkbox" required/u);
assert.match(contactPage, /id="reply"[\s\S]*?type="email"[\s\S]*?required/u);
assert.match(contactPage, /\/legal\/\?lang=en#privacy/u);
const homePage = await readFile(path.join(root, 'dist/index.html'), 'utf8');
assert.match(homePage, /id="chatFlow"/u);
assert.doesNotMatch(homePage, /mailto:/u);
const chatSource = await readFile(path.join(root, 'chat.js'), 'utf8');
assert.match(chatSource, /internationalTransferConsent/u);
assert.match(chatSource, /session_start/u);
assert.match(chatSource, /otp_verify/u);
const chatInboxFunction = await readFile(
  path.join(root, 'supabase/functions/chat-inbox/index.ts'),
  'utf8',
);
assert.match(chatInboxFunction, /consentTimesValid/u);
assert.match(chatInboxFunction, /action === 'session_start'/u);
assert.match(chatInboxFunction, /action === 'otp_verify'/u);
assert.match(chatInboxFunction, /action === 'submit_consultation'/u);
assert.match(chatInboxFunction, /action === 'contact_submit'/u);
assert.match(chatInboxFunction, /rpc\/verify_consultation_otp/u);
assert.doesNotMatch(chatInboxFunction, /conversations\?email/u);
assert.match(homePage, /data-service-price/u);
assert.doesNotMatch(homePage, /Final cost confirmed after consultation/u);
const serviceData = await readFile(path.join(root, 'service-data.js'), 'utf8');
assert.match(serviceData, /export const PRICE_NOTE/u);
const toolsIndex = await readFile(path.join(root, 'tools/index.html'), 'utf8');
assert.match(
  toolsIndex,
  /<svg\s+class="catalog-preview-refresh"\s+id="refresh-spotlight"\s+role="button"\s+tabindex="0"\s+aria-label="Show another random tool"/u,
  'the featured-tool refresh icon is itself a keyboard-accessible control',
);
const refreshClassIndex = toolsIndex.indexOf('class="catalog-preview-refresh"');
const refreshMarkupStart = toolsIndex.lastIndexOf('<svg', refreshClassIndex);
const refreshMarkupEnd = toolsIndex.indexOf('</svg>', refreshMarkupStart);
assert.ok(refreshMarkupStart >= 0 && refreshMarkupEnd > refreshMarkupStart);
const previousButtonStart = toolsIndex.lastIndexOf('<button', refreshMarkupStart);
const previousButtonEnd = toolsIndex.lastIndexOf('</button>', refreshMarkupStart);
assert.ok(
  previousButtonStart < 0 || previousButtonEnd > previousButtonStart,
  'the featured-tool refresh icon is not nested inside a button',
);
assert.doesNotMatch(
  toolsIndex.slice(refreshMarkupStart, refreshMarkupEnd + '</svg>'.length),
  /<button\b|<\/button>/u,
  'the featured-tool refresh icon does not contain a button',
);
assert.match(
  toolsIndex,
  /<svg\s+class="catalog-preview-refresh-glyph"[\s\S]*?x="14"[\s\S]*?y="14"[\s\S]*?width="16"[\s\S]*?height="16"[\s\S]*?viewBox="0 0 24 24"/u,
  'the 16px refresh glyph is centered inside its 44px hit target',
);
assert.match(catalogSource, /renderSpotlight\(true\)/u);
assert.match(catalogSource, /refreshSpotlight\.addEventListener\('keydown'/u);
assert.match(catalogSource, /event\.key === 'Enter'[\s\S]*?refreshSpotlight\.click\(\)/u);
assert.match(catalogSource, /else if \(event\.key === ' '\) \{\s*event\.preventDefault\(\);/u);
assert.match(catalogSource, /refreshSpotlight\.addEventListener\('keyup'/u);
assert.match(catalogSource, /event\.key !== ' '[\s\S]*?refreshSpotlight\.click\(\)/u);
const toolsStyles = await readFile(path.join(root, 'tools/shared/tools.css'), 'utf8');
assert.doesNotMatch(
  catalogSource,
  /is-spinning|catalog-preview-refresh-spin/u,
  'refreshing a featured tool does not trigger an icon animation',
);
assert.doesNotMatch(
  toolsStyles,
  /catalog-preview-refresh-spin|catalog-preview-refresh\.is-spinning|\.catalog-preview-refresh-glyph\s*\{[^}]*transform/u,
  'the featured-tool refresh glyph stays still',
);
assert.match(
  toolsStyles,
  /\.catalog-preview-refresh\s*\{[^}]*border:\s*0;[^}]*background:\s*transparent;/u,
  'the refresh hit target has no visible border or background',
);
assert.match(
  toolsStyles,
  /\.catalog-preview-refresh:focus-visible\s*\{\s*outline:\s*none;[\s\S]*?\.catalog-preview-refresh:focus-visible \.catalog-preview-refresh-glyph path\s*\{\s*stroke-width:\s*2\.2;/u,
  'keyboard focus is shown on the icon itself without drawing a circular outline',
);
assert.match(
  toolsStyles,
  /\.catalog-hero-preview\s*\{[^}]*height:\s*280px;[^}]*min-height:\s*280px;/u,
  'the featured-tool card has a fixed desktop height',
);
assert.match(
  toolsStyles,
  /@media \(max-width: 640px\)[\s\S]*?\.catalog-hero-preview\s*\{[^}]*height:\s*256px;[^}]*min-height:\s*256px;/u,
  'the featured-tool card keeps a fixed mobile height',
);
assert.match(
  blogViewCountsMigration,
  /create or replace function public\.get_blog_post_view_counts/u,
);
assert.match(blogViewCountsMigration, /from public, anon, authenticated;/u);
assert.match(blogViewCountsMigration, /to service_role;/u);
assert.match(publicCache, /localStorage\.getItem/u);
assert.match(publicCache, /localStorage\.setItem/u);
assert.match(publicCache, /staleAt/u);
await readFile(path.join(root, 'dist/public-cache.js'));
assert.match(requestBoardFeature, /readPublicCache/u);
assert.match(requestBoardFeature, /writePublicCache/u);
assert.match(requestBoardFeature, /removePublicCache/u);
assert.match(
  await readFile(path.join(root, 'blog/list-views.js'), 'utf8'),
  /action: 'blog_views'/u,
);
assert.match(await readFile(path.join(root, 'blog/views.js'), 'utf8'), /blog-view-counted:/u);
assert.match(publicContentFunction, /readLimitedBody/u);
assert.match(publicContentFunction, /localOriginPattern/u);
assert.doesNotMatch(publicSupabaseClient, /SERVICE_ROLE|service_role/u);
assert.match(await readFile(path.join(root, 'dist/robots.txt'), 'utf8'), /sitemap\.xml/u);
console.log(
  'Tool logic, document archives, sandboxes, request-board build, blog authors/views, RSS, and sitemap checks passed.',
);
