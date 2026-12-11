import { copyText, setStatus } from '../shared/clipboard.js';
import { convertText, detectCsvDelimiter, parseCsv } from '../shared/format-convert.js';

const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('convert-input'));
const output = /** @type {HTMLElement} */ (document.getElementById('convert-output'));
const status = /** @type {HTMLElement} */ (document.getElementById('convert-status'));
const inputFormat = /** @type {HTMLSelectElement} */ (document.getElementById('input-format'));
const outputFormat = /** @type {HTMLSelectElement} */ (document.getElementById('output-format'));
const copyButton = /** @type {HTMLButtonElement} */ (document.getElementById('copy-converted'));
const downloadButton = /** @type {HTMLButtonElement} */ (
  document.getElementById('download-converted')
);
const csvTools = /** @type {HTMLElement} */ (document.getElementById('csv-tools'));
const csvFile = /** @type {HTMLInputElement} */ (document.getElementById('csv-file'));
const csvEncoding = /** @type {HTMLSelectElement} */ (document.getElementById('csv-encoding'));
const csvDelimiter = /** @type {HTMLSelectElement} */ (document.getElementById('csv-delimiter'));
const csvHasHeader = /** @type {HTMLInputElement} */ (document.getElementById('csv-has-header'));
const csvTrimValues = /** @type {HTMLInputElement} */ (document.getElementById('csv-trim-values'));
const csvRemoveEmptyRows = /** @type {HTMLInputElement} */ (
  document.getElementById('csv-remove-empty-rows')
);
const csvRemoveEmptyColumns = /** @type {HTMLInputElement} */ (
  document.getElementById('csv-remove-empty-columns')
);
const csvProtectFormulas = /** @type {HTMLInputElement} */ (
  document.getElementById('csv-protect-formulas')
);
const csvPreview = /** @type {HTMLDetailsElement} */ (document.getElementById('csv-preview'));
const csvPreviewSummary = /** @type {HTMLElement} */ (
  document.getElementById('csv-preview-summary')
);
const csvPreviewTable = /** @type {HTMLTableElement} */ (
  document.getElementById('csv-preview-table')
);
const MAX_CSV_BYTES = 5 * 1024 * 1024;
let outputIsCurrent = false;
let selectedCsvFile = null;

function getCsvOptions() {
  return {
    delimiter: csvDelimiter.value,
    hasHeader: csvHasHeader.checked,
    trimValues: csvTrimValues.checked,
    removeEmptyRows: csvRemoveEmptyRows.checked,
    removeEmptyColumns: csvRemoveEmptyColumns.checked,
    protectFormulas: csvProtectFormulas.checked,
  };
}

function invalidateOutput() {
  if (!outputIsCurrent) return;
  outputIsCurrent = false;
  output.textContent = 'Converted data will appear here.';
  copyButton.disabled = true;
  downloadButton.disabled = true;
  setStatus(status, 'Choose the output format and convert again.');
}

function renderCsvPreview(open = false) {
  if (inputFormat.value !== 'csv' || !input.value.trim()) {
    csvPreview.hidden = true;
    csvPreviewTable.replaceChildren();
    return;
  }

  csvPreview.hidden = false;
  try {
    const options = getCsvOptions();
    const delimiter =
      options.delimiter === 'auto' ? detectCsvDelimiter(input.value) : options.delimiter;
    const records = parseCsv(input.value, { ...options, delimiter });
    const headers = records.length ? Object.keys(records[0]) : [];
    const visibleHeaders = headers.slice(0, 12);
    const visibleRecords = records.slice(0, 8);
    csvPreviewTable.replaceChildren();
    csvPreviewTable.setAttribute('aria-label', 'Preview of cleaned CSV data');

    if (visibleHeaders.length) {
      const head = document.createElement('thead');
      const headerRow = document.createElement('tr');
      for (const header of visibleHeaders) {
        const cell = document.createElement('th');
        cell.scope = 'col';
        cell.textContent = header;
        headerRow.append(cell);
      }
      head.append(headerRow);

      const body = document.createElement('tbody');
      for (const record of visibleRecords) {
        const row = document.createElement('tr');
        for (const header of visibleHeaders) {
          const cell = document.createElement('td');
          cell.textContent = record[header] ?? '';
          row.append(cell);
        }
        body.append(row);
      }
      csvPreviewTable.append(head, body);
    }

    const delimiterName = { ',': 'comma', '\t': 'tab', ';': 'semicolon', '|': 'pipe' }[delimiter];
    const rowNote = records.length > visibleRecords.length ? ' · showing first 8 rows' : '';
    const columnNote = headers.length > visibleHeaders.length ? ' · first 12 columns' : '';
    csvPreviewSummary.textContent = records.length
      ? `${records.length.toLocaleString()} data rows · ${headers.length} columns · ${delimiterName} separated${rowNote}${columnNote}`
      : 'No data rows to preview.';
    if (open) csvPreview.open = true;
  } catch (error) {
    csvPreviewTable.replaceChildren();
    csvPreviewSummary.textContent =
      error instanceof Error ? `Preview unavailable: ${error.message}` : 'CSV preview unavailable.';
    if (open) csvPreview.open = true;
  }
}

function updateFormats() {
  csvTools.hidden = inputFormat.value !== 'csv';
  invalidateOutput();
  if (inputFormat.value === 'csv') renderCsvPreview(true);
  else csvPreview.hidden = true;
}

function convert() {
  if (!input.value.trim()) {
    outputIsCurrent = false;
    output.textContent = 'Converted data will appear here.';
    copyButton.disabled = true;
    downloadButton.disabled = true;
    setStatus(status, 'Add data to get started.');
    return;
  }
  try {
    const options = inputFormat.value === 'csv' ? getCsvOptions() : {};
    if (inputFormat.value === 'csv') renderCsvPreview(true);
    output.textContent = convertText(input.value, inputFormat.value, outputFormat.value, options);
    outputIsCurrent = Boolean(output.textContent);
    copyButton.disabled = !outputIsCurrent;
    downloadButton.disabled = !outputIsCurrent;
    const message =
      inputFormat.value === 'csv' && outputFormat.value === 'csv'
        ? 'Cleaned and normalized the CSV data.'
        : `Converted ${inputFormat.value.toUpperCase()} to ${outputFormat.value.toUpperCase()}.`;
    setStatus(status, message, 'success');
  } catch (error) {
    outputIsCurrent = false;
    output.textContent = '';
    copyButton.disabled = true;
    downloadButton.disabled = true;
    setStatus(
      status,
      error instanceof Error ? error.message : 'Check the input and try again.',
      'error',
    );
  }
}

async function readCsvFile(file) {
  selectedCsvFile = file;
  if (inputFormat.value !== 'csv') {
    inputFormat.value = 'csv';
    updateFormats();
  }
  if (file.size > MAX_CSV_BYTES) {
    setStatus(status, 'Choose a CSV or TSV file smaller than 5 MB.', 'error');
    return;
  }
  try {
    const decoder = new TextDecoder(csvEncoding.value, { fatal: true });
    input.value = decoder.decode(await file.arrayBuffer());
    invalidateOutput();
    renderCsvPreview(true);
    setStatus(status, `Loaded ${file.name} locally. The file was not uploaded.`, 'success');
  } catch {
    setStatus(
      status,
      'This file could not be decoded with the selected encoding. Try UTF-8 or CP949 / EUC-KR.',
      'error',
    );
  }
}

document.getElementById('convert-data').addEventListener('click', convert);
inputFormat.addEventListener('change', updateFormats);
outputFormat.addEventListener('change', invalidateOutput);
input.addEventListener('input', () => {
  invalidateOutput();
  if (inputFormat.value === 'csv') renderCsvPreview();
});
document.getElementById('load-convert-example').addEventListener('click', () => {
  selectedCsvFile = null;
  csvFile.value = '';
  inputFormat.value = 'json';
  outputFormat.value = 'yaml';
  updateFormats();
  input.value = JSON.stringify(
    [
      { name: 'Notebook', quantity: 2, ready: true },
      { name: 'Pencil', quantity: 5, ready: false },
    ],
    null,
    2,
  );
  convert();
  input.focus();
});
document.getElementById('clear-convert').addEventListener('click', () => {
  selectedCsvFile = null;
  csvFile.value = '';
  input.value = '';
  output.textContent = 'Converted data will appear here.';
  outputIsCurrent = false;
  copyButton.disabled = true;
  downloadButton.disabled = true;
  renderCsvPreview();
  setStatus(status, 'Input cleared.');
  input.focus();
});
csvFile.addEventListener('change', async () => {
  const file = csvFile.files?.[0];
  if (file) await readCsvFile(file);
});
csvEncoding.addEventListener('change', async () => {
  if (selectedCsvFile) await readCsvFile(selectedCsvFile);
});
for (const control of [
  csvDelimiter,
  csvHasHeader,
  csvTrimValues,
  csvRemoveEmptyRows,
  csvRemoveEmptyColumns,
  csvProtectFormulas,
]) {
  control.addEventListener('change', () => {
    invalidateOutput();
    renderCsvPreview();
  });
}
copyButton.addEventListener('click', () => copyText(output.textContent, status));
downloadButton.addEventListener('click', () => {
  const extension = outputFormat.value === 'yaml' ? 'yml' : outputFormat.value;
  const blob = new Blob([output.textContent], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `converted-data.${extension}`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  setStatus(status, `Downloaded converted-data.${extension}.`, 'success');
});

updateFormats();
