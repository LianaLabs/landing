import { copyText, setStatus } from '../shared/clipboard.js';

const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('case-input'));
const output = /** @type {HTMLTextAreaElement} */ (document.getElementById('case-output'));
const status = /** @type {HTMLElement} */ (document.getElementById('case-status'));
const copyButton = /** @type {HTMLButtonElement} */ (document.getElementById('copy-case'));

function titleCase(text) {
  return text.toLocaleLowerCase().replace(/(^|[\s"'([{—–-])(\p{L})/gu, (_, prefix, letter) => {
    return `${prefix}${letter.toLocaleUpperCase()}`;
  });
}

function sentenceCase(text) {
  return text
    .toLocaleLowerCase()
    .replace(/(^\s*\p{L}|[.!?]\s+\p{L})/gu, match => match.toLocaleUpperCase());
}

function convert(mode) {
  if (!input.value) {
    output.value = '';
    copyButton.disabled = true;
    setStatus(status, 'Enter text to get started.');
    return;
  }

  const conversions = {
    upper: value => value.toLocaleUpperCase(),
    lower: value => value.toLocaleLowerCase(),
    title: titleCase,
    sentence: sentenceCase,
  };
  output.value = conversions[mode](input.value);
  copyButton.disabled = false;
  setStatus(status, 'Text converted. Review the result before copying.', 'success');
}

for (const button of document.querySelectorAll('[data-case]')) {
  button.addEventListener('click', () => convert(button.dataset.case));
}

document.getElementById('case-example').addEventListener('click', () => {
  input.value = 'a small tool can make a repeated task easier. THIS IS A SAMPLE SENTENCE.';
  input.focus();
  setStatus(status, 'Example text loaded. Choose a case to convert it.');
});
document.getElementById('case-clear').addEventListener('click', () => {
  input.value = '';
  output.value = '';
  copyButton.disabled = true;
  setStatus(status, 'Text cleared.');
  input.focus();
});
copyButton.addEventListener('click', () => copyText(output.value, status));
