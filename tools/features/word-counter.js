const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('counter-input'));
const wordCount = /** @type {HTMLElement} */ (document.getElementById('word-count'));
const characterCount = /** @type {HTMLElement} */ (document.getElementById('character-count'));
const lineCount = /** @type {HTMLElement} */ (document.getElementById('line-count'));
const readingTime = /** @type {HTMLElement} */ (document.getElementById('reading-time'));
const status = /** @type {HTMLElement} */ (document.getElementById('counter-status'));

function updateCounts() {
  const text = input.value;
  const words = text.trim() ? (text.trim().match(/\S+/gu) ?? []).length : 0;
  const characters = Array.from(text).length;
  const lines = text.length ? text.split(/\r\n|\r|\n/u).length : 0;
  const minutes = Math.ceil(words / 200);

  wordCount.textContent = String(words);
  characterCount.textContent = String(characters);
  lineCount.textContent = String(lines);
  readingTime.textContent = `${minutes} min`;
}

input.addEventListener('input', updateCounts);
document.getElementById('counter-example').addEventListener('click', () => {
  input.value =
    'A short note can be easier to keep than a long plan. Write down the next useful thing, then come back to it when you have time.';
  updateCounts();
  status.textContent = 'Example text loaded. Counts updated.';
  input.focus();
});
document.getElementById('counter-clear').addEventListener('click', () => {
  input.value = '';
  updateCounts();
  status.textContent = 'Text cleared.';
  input.focus();
});

updateCounts();
