import { copyText, setStatus } from '../shared/clipboard.js';

const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('json-input'));
const output = /** @type {HTMLElement} */ (document.getElementById('json-output'));
const status = /** @type {HTMLElement} */ (document.getElementById('json-status'));
const indent = /** @type {HTMLSelectElement} */ (document.getElementById('indent-size'));
const copyButton = /** @type {HTMLButtonElement} */ (document.getElementById('copy-json'));

function transformJson(compact = false) {
  if (!input.value.trim()) {
    output.textContent = 'Formatted JSON will appear here.';
    copyButton.disabled = true;
    setStatus(status, 'Enter JSON to get started.');
    return;
  }
  try {
    const parsed = JSON.parse(input.value);
    output.textContent = JSON.stringify(parsed, null, compact ? 0 : Number(indent.value));
    copyButton.disabled = false;
    setStatus(
      status,
      compact ? 'Valid JSON. Whitespace removed.' : 'Valid JSON. Formatting complete.',
      'success',
    );
  } catch (error) {
    output.textContent = '';
    copyButton.disabled = true;
    const message = error instanceof Error ? error.message : 'Check the JSON syntax and try again.';
    setStatus(status, `Invalid JSON: ${message}`, 'error');
  }
}

document.getElementById('format-json').addEventListener('click', () => transformJson());
document.getElementById('minify-json').addEventListener('click', () => transformJson(true));
document.getElementById('load-example').addEventListener('click', () => {
  input.value = JSON.stringify(
    {
      project: 'Field notes',
      entries: [
        { title: 'Morning walk', complete: true },
        { title: 'Send a draft', complete: false },
      ],
    },
    null,
    2,
  );
  input.focus();
  transformJson();
});
document.getElementById('clear-json').addEventListener('click', () => {
  input.value = '';
  output.textContent = 'Formatted JSON will appear here.';
  copyButton.disabled = true;
  setStatus(status, 'Input cleared.');
  input.focus();
});
indent.addEventListener('change', () => {
  if (output.textContent && output.textContent !== 'Formatted JSON will appear here.')
    transformJson();
});
copyButton.addEventListener('click', () => copyText(output.textContent, status));
