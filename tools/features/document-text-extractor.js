import { copyText, setStatus } from '../shared/clipboard.js';
import {
  formatPresentationSlides,
  formatSpreadsheetRows,
  parseOfficeDocument,
} from '../shared/office-extract.js';

const fileInput = /** @type {HTMLInputElement} */ (document.getElementById('document-file'));
const output = /** @type {HTMLTextAreaElement} */ (document.getElementById('document-output'));
const status = /** @type {HTMLElement} */ (document.getElementById('document-status'));
const fileName = /** @type {HTMLElement} */ (document.getElementById('document-name'));
const copyButton = /** @type {HTMLButtonElement} */ (document.getElementById('copy-document'));
const downloadButton = /** @type {HTMLButtonElement} */ (
  document.getElementById('download-document')
);
const spreadsheetOptions = /** @type {HTMLElement} */ (
  document.getElementById('spreadsheet-options')
);
const sheetSelect = /** @type {HTMLSelectElement} */ (document.getElementById('spreadsheet-sheet'));
const spreadsheetFormat = /** @type {HTMLSelectElement} */ (
  document.getElementById('spreadsheet-format')
);
const presentationNotesOption = /** @type {HTMLElement} */ (
  document.getElementById('presentation-notes-option')
);
const includeSpeakerNotes = /** @type {HTMLInputElement} */ (
  document.getElementById('include-speaker-notes')
);
let documentResult = null;
let activeFile = null;
let readSequence = 0;
let outputExtension = 'txt';

function setAvailable(available) {
  copyButton.disabled = !available;
  downloadButton.disabled = !available;
}

function safeFilenamePart(value) {
  return value.replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^-+|-+$/gu, '') || 'document';
}

function renderOutput() {
  if (!documentResult) return;
  if (documentResult.type === 'spreadsheet') {
    const index = Number(sheetSelect.value) || 0;
    const sheet = documentResult.sheets[index];
    if (!sheet) {
      output.value = '';
      outputExtension = 'txt';
      setAvailable(false);
      setStatus(status, 'Choose a worksheet to continue.', 'error');
      return;
    }
    const format = spreadsheetFormat.value;
    output.value = formatSpreadsheetRows(sheet.rows, format);
    outputExtension = format === 'text' ? 'txt' : format;
    downloadButton.textContent = `Download .${outputExtension}`;
    setAvailable(Boolean(output.value.trim()));
    setStatus(
      status,
      `${sheet.name} · ${sheet.rows.length.toLocaleString()} rows · ${format.toUpperCase()} output.`,
      'success',
    );
    return;
  }

  if (documentResult.type === 'presentation') {
    output.value = formatPresentationSlides(documentResult.slides, includeSpeakerNotes.checked);
  } else {
    output.value = documentResult.text;
  }
  outputExtension = 'txt';
  downloadButton.textContent = 'Download .txt';
  setAvailable(Boolean(output.value.trim()));
}

function resetDocumentOptions() {
  documentResult = null;
  activeFile = null;
  spreadsheetOptions.hidden = true;
  presentationNotesOption.hidden = true;
  sheetSelect.replaceChildren();
  spreadsheetFormat.value = 'text';
  includeSpeakerNotes.checked = true;
  outputExtension = 'txt';
  downloadButton.textContent = 'Download .txt';
}

fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  const sequence = ++readSequence;
  if (!file) return;
  output.value = '';
  setAvailable(false);
  resetDocumentOptions();
  activeFile = file;
  fileName.textContent = file.name;
  setStatus(status, 'Reading this file in your browser…');

  try {
    const result = await parseOfficeDocument(file);
    if (sequence !== readSequence) return;
    documentResult = result;
    if (result.type === 'spreadsheet') {
      spreadsheetOptions.hidden = false;
      for (const [index, sheet] of result.sheets.entries()) {
        const option = document.createElement('option');
        option.value = String(index);
        option.textContent = sheet.name;
        sheetSelect.append(option);
      }
    }
    presentationNotesOption.hidden = result.type !== 'presentation';
    renderOutput();
    if (output.value.trim()) {
      const detail =
        result.type === 'spreadsheet'
          ? `worksheet data from ${file.name}`
          : result.type === 'presentation'
            ? `slides from ${file.name}`
            : `document structure from ${file.name}`;
      setStatus(status, `Extracted ${detail}. The file was not uploaded.`, 'success');
    } else {
      throw new Error('No readable text was found in this document.');
    }
  } catch (error) {
    if (sequence !== readSequence) return;
    output.value = '';
    resetDocumentOptions();
    setAvailable(false);
    setStatus(
      status,
      error instanceof Error ? error.message : 'This document could not be read.',
      'error',
    );
  }
});

sheetSelect.addEventListener('change', renderOutput);
spreadsheetFormat.addEventListener('change', renderOutput);
includeSpeakerNotes.addEventListener('change', renderOutput);
copyButton.addEventListener('click', () => copyText(output.value, status));

downloadButton.addEventListener('click', () => {
  if (!output.value.trim()) return;
  const base = safeFilenamePart((activeFile?.name ?? 'document').replace(/\.[^.]+$/u, ''));
  const sheet =
    documentResult?.type === 'spreadsheet'
      ? `-${safeFilenamePart(documentResult.sheets[Number(sheetSelect.value) || 0]?.name ?? 'sheet')}`
      : '';
  const name = `${base}${sheet}-${outputExtension}`;
  const mimeType =
    outputExtension === 'csv'
      ? 'text/csv;charset=utf-8'
      : outputExtension === 'json'
        ? 'application/json;charset=utf-8'
        : 'text/plain;charset=utf-8';
  const blob = new Blob([output.value], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  setStatus(status, `Downloaded ${name}.`, 'success');
});

document.getElementById('clear-document').addEventListener('click', () => {
  readSequence += 1;
  fileInput.value = '';
  fileName.textContent = 'No file selected';
  output.value = '';
  resetDocumentOptions();
  setAvailable(false);
  setStatus(status, 'Document cleared.');
});
