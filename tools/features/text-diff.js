import { copyText, setStatus } from '../shared/clipboard.js';
import { diffLines } from '../shared/text-diff.js';

const before = /** @type {HTMLTextAreaElement} */ (document.getElementById('diff-before'));
const after = /** @type {HTMLTextAreaElement} */ (document.getElementById('diff-after'));
const output = /** @type {HTMLElement} */ (document.getElementById('diff-output'));
const summary = /** @type {HTMLElement} */ (document.getElementById('diff-summary'));
const status = /** @type {HTMLElement} */ (document.getElementById('diff-status'));
const copyButton = /** @type {HTMLButtonElement} */ (document.getElementById('copy-diff'));

function compare() {
  try {
    const result = diffLines(before.value, after.value);
    const fragment = document.createDocumentFragment();
    const plainLines = [];
    for (const line of result.lines) {
      const row = document.createElement('span');
      row.className = `diff-line diff-line--${line.type}`;
      const prefix = line.type === 'added' ? '+ ' : line.type === 'removed' ? '− ' : '  ';
      row.textContent = `${prefix}${line.text || ' '}`;
      plainLines.push(`${prefix}${line.text}`);
      fragment.append(row);
    }
    output.replaceChildren(fragment);
    summary.textContent = `${result.added} added · ${result.removed} removed`;
    copyButton.disabled = result.lines.length === 0;
    copyButton.dataset.diff = plainLines.join('\n');
    setStatus(status, 'Text comparison complete.', 'success');
  } catch (error) {
    output.textContent = '';
    summary.textContent = 'Comparison unavailable.';
    copyButton.disabled = true;
    setStatus(
      status,
      error instanceof Error ? error.message : 'Shorten the text and try again.',
      'error',
    );
  }
}

document.getElementById('compare-text').addEventListener('click', compare);
document.getElementById('diff-example').addEventListener('click', () => {
  before.value = 'A short note\nA useful next step\nReview the result';
  after.value = 'A short note\nA clear next step\nShare the result';
  compare();
});
document.getElementById('clear-diff').addEventListener('click', () => {
  before.value = '';
  after.value = '';
  output.textContent = 'Compare two drafts to see their line changes.';
  summary.textContent = '';
  copyButton.disabled = true;
  setStatus(status, 'Both drafts cleared.');
});
copyButton.addEventListener('click', () => copyText(copyButton.dataset.diff ?? '', status));
