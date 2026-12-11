import { copyText, setStatus } from '../shared/clipboard.js';
import { createUuid } from '../shared/uuid.js';

const count = /** @type {HTMLSelectElement} */ (document.getElementById('uuid-count'));
const output = /** @type {HTMLTextAreaElement} */ (document.getElementById('uuid-output'));
const status = /** @type {HTMLElement} */ (document.getElementById('uuid-status'));
const copyButton = /** @type {HTMLButtonElement} */ (document.getElementById('copy-uuids'));

document.getElementById('generate-uuids').addEventListener('click', () => {
  try {
    output.value = Array.from({ length: Number(count.value) }, () => createUuid()).join('\n');
    copyButton.disabled = false;
    setStatus(
      status,
      `${count.value} version 4 UUID${count.value === '1' ? '' : 's'} generated.`,
      'success',
    );
  } catch (error) {
    output.value = '';
    copyButton.disabled = true;
    setStatus(
      status,
      error instanceof Error ? error.message : 'Secure generation is unavailable.',
      'error',
    );
  }
});

copyButton.addEventListener('click', () => copyText(output.value, status));
