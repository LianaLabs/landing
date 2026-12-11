import { copyText, setStatus } from '../shared/clipboard.js';
import { decodeBase64, encodeBase64 } from '../shared/text-codecs.js';

const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('base64-input'));
const mode = /** @type {HTMLSelectElement} */ (document.getElementById('base64-mode'));
const output = /** @type {HTMLElement} */ (document.getElementById('base64-output'));
const status = /** @type {HTMLElement} */ (document.getElementById('base64-status'));
const copyButton = /** @type {HTMLButtonElement} */ (document.getElementById('copy-base64'));

function convert() {
  try {
    output.textContent =
      mode.value === 'encode' ? encodeBase64(input.value) : decodeBase64(input.value);
    copyButton.disabled = !input.value;
    setStatus(
      status,
      mode.value === 'encode' ? 'UTF-8 text encoded.' : 'Base64 decoded as UTF-8 text.',
      'success',
    );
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

document.getElementById('convert-base64').addEventListener('click', convert);
mode.addEventListener('change', () => {
  output.textContent = '';
  copyButton.disabled = true;
  setStatus(status, 'Choose an action, then convert the text.');
});
document.getElementById('base64-example').addEventListener('click', () => {
  input.value = 'Hello, world! 안녕하세요';
  mode.value = 'encode';
  input.focus();
  setStatus(status, 'UTF-8 example loaded.');
});
document.getElementById('clear-base64').addEventListener('click', () => {
  input.value = '';
  output.textContent = '';
  copyButton.disabled = true;
  setStatus(status, 'Text cleared.');
  input.focus();
});
document
  .getElementById('copy-base64')
  .addEventListener('click', () => copyText(output.textContent, status));
