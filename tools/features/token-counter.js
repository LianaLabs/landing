import { estimateTokens } from '../shared/token-estimate.js';

const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('token-input'));
const tokenCount = /** @type {HTMLElement} */ (document.getElementById('estimated-tokens'));
const wordCount = /** @type {HTMLElement} */ (document.getElementById('token-words'));
const characterCount = /** @type {HTMLElement} */ (document.getElementById('token-characters'));
const status = /** @type {HTMLElement} */ (document.getElementById('token-status'));

function update() {
  const result = estimateTokens(input.value);
  tokenCount.textContent = result.estimatedTokens.toLocaleString();
  wordCount.textContent = result.words.toLocaleString();
  characterCount.textContent = result.characters.toLocaleString();
  status.textContent = input.value
    ? 'Estimate updated. Results vary by model and tokenizer.'
    : 'Enter text to estimate its token length.';
}

input.addEventListener('input', update);
document.getElementById('token-example').addEventListener('click', () => {
  input.value =
    'A small tool can make a repeated task easier. 토큰 수는 모델별로 달라질 수 있어요.';
  update();
  input.focus();
});
document.getElementById('clear-token').addEventListener('click', () => {
  input.value = '';
  update();
  input.focus();
});

update();
