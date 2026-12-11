import { copyText, setStatus } from '../shared/clipboard.js';
import { dateToTimestamp, timestampToDate } from '../shared/timestamp.js';

const input = /** @type {HTMLInputElement} */ (document.getElementById('timestamp-input'));
const mode = /** @type {HTMLSelectElement} */ (document.getElementById('timestamp-mode'));
const output = /** @type {HTMLElement} */ (document.getElementById('timestamp-output'));
const status = /** @type {HTMLElement} */ (document.getElementById('timestamp-status'));
const copyButton = /** @type {HTMLButtonElement} */ (document.getElementById('copy-timestamp'));

function convert() {
  try {
    const result =
      mode.value === 'to-date' ? timestampToDate(input.value) : dateToTimestamp(input.value);
    output.textContent = [
      `ISO 8601 (UTC): ${result.iso}`,
      `Unix seconds: ${result.seconds}`,
      `Unix milliseconds: ${result.milliseconds}`,
    ].join('\n');
    copyButton.disabled = false;
    setStatus(status, 'Date and timestamp converted.', 'success');
  } catch (error) {
    output.textContent = '';
    copyButton.disabled = true;
    setStatus(
      status,
      error instanceof Error ? error.message : 'Check the input and try again.',
      'error',
    );
  }
}

document.getElementById('convert-timestamp').addEventListener('click', convert);
mode.addEventListener('change', () => {
  input.value = '';
  output.textContent = '';
  copyButton.disabled = true;
  setStatus(
    status,
    mode.value === 'to-date'
      ? 'Enter a Unix timestamp in seconds or milliseconds.'
      : 'Enter an ISO 8601 date or another browser-readable date.',
  );
});
document.getElementById('current-timestamp').addEventListener('click', () => {
  input.value = String(Date.now());
  mode.value = 'to-date';
  convert();
});
document.getElementById('timestamp-example').addEventListener('click', () => {
  input.value = mode.value === 'to-date' ? '1735689600' : '2025-01-01T00:00:00Z';
  input.focus();
  convert();
});
document.getElementById('clear-timestamp').addEventListener('click', () => {
  input.value = '';
  output.textContent = '';
  copyButton.disabled = true;
  setStatus(status, 'Input cleared.');
  input.focus();
});
copyButton.addEventListener('click', () => copyText(output.textContent, status));
