import { copyText, setStatus } from '../shared/clipboard.js';
import { transformUrl } from '../shared/text-codecs.js';

const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('url-input'));
const mode = /** @type {HTMLSelectElement} */ (document.getElementById('url-mode'));
const output = /** @type {HTMLElement} */ (document.getElementById('url-output'));
const status = /** @type {HTMLElement} */ (document.getElementById('url-status'));
const copyButton = /** @type {HTMLButtonElement} */ (document.getElementById('copy-url'));

function convert() {
  try {
    output.textContent = transformUrl(input.value, mode.value);
    copyButton.disabled = !input.value;
    setStatus(
      status,
      mode.value === 'encode' ? 'URL component encoded.' : 'Percent-encoded text decoded.',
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

document.getElementById('convert-url').addEventListener('click', convert);
document.getElementById('url-mode').addEventListener('change', () => {
  output.textContent = '';
  copyButton.disabled = true;
  setStatus(status, 'Choose an action, then convert the text.');
});
document.getElementById('url-example').addEventListener('click', () => {
  input.value = 'search?q=green tea & café';
  input.focus();
  setStatus(status, 'Example loaded.');
});
document.getElementById('clear-url').addEventListener('click', () => {
  input.value = '';
  output.textContent = '';
  copyButton.disabled = true;
  setStatus(status, 'Text cleared.');
  input.focus();
});
copyButton.addEventListener('click', () => copyText(output.textContent, status));
