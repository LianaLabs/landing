import { setStatus } from '../shared/clipboard.js';
import { regexWorkerSource } from '../shared/regex-worker-source.js';

const pattern = /** @type {HTMLInputElement} */ (document.getElementById('regex-pattern'));
const flags = /** @type {HTMLInputElement} */ (document.getElementById('regex-flags'));
const text = /** @type {HTMLTextAreaElement} */ (document.getElementById('regex-text'));
const summary = /** @type {HTMLElement} */ (document.getElementById('regex-summary'));
const matchesList = /** @type {HTMLOListElement} */ (document.getElementById('regex-matches'));
const status = /** @type {HTMLElement} */ (document.getElementById('regex-status'));
const testButton = /** @type {HTMLButtonElement} */ (document.getElementById('test-regex'));
let activeWorker;
let activeWorkerUrl = '';
let timeoutId = 0;

function stopWorker() {
  if (timeoutId) window.clearTimeout(timeoutId);
  timeoutId = 0;
  activeWorker?.terminate();
  if (activeWorkerUrl) URL.revokeObjectURL(activeWorkerUrl);
  activeWorker = undefined;
  activeWorkerUrl = '';
}

function renderMatches(result) {
  matchesList.replaceChildren();
  const matches = Array.isArray(result.matches) ? result.matches : [];
  summary.replaceChildren();

  const count = document.createElement('strong');
  count.textContent = String(matches.length);
  const label = document.createElement('span');
  label.textContent = result.truncated ? 'First 100 matches shown' : 'matches found';
  summary.append(count, label);

  for (const match of matches) {
    const item = document.createElement('li');
    const index = document.createElement('span');
    index.textContent = `@ ${match.index}`;
    const value = document.createElement('code');
    value.textContent = match.text || '(empty match)';
    item.append(index, value);
    matchesList.append(item);
  }
  setStatus(
    status,
    result.truncated
      ? 'Stopped listing after 100 matches.'
      : `Test complete in an isolated worker.`,
    'success',
  );
}

function test() {
  stopWorker();
  summary.textContent = 'Testing…';
  matchesList.replaceChildren();
  if (!pattern.value) {
    summary.textContent = 'Enter a regular expression.';
    setStatus(status, 'Add a pattern before testing.', 'error');
    return;
  }
  if (text.value.length > 10_000) {
    summary.textContent = 'Text limit exceeded.';
    setStatus(status, 'Test up to 10,000 characters at a time.', 'error');
    return;
  }

  try {
    activeWorkerUrl = URL.createObjectURL(
      new Blob([regexWorkerSource()], { type: 'text/javascript' }),
    );
    activeWorker = new Worker(activeWorkerUrl);
    const worker = activeWorker;
    worker.onmessage = event => {
      if (worker !== activeWorker) return;
      stopWorker();
      if (event.data.error) {
        summary.textContent = 'Pattern error.';
        setStatus(status, event.data.error, 'error');
        return;
      }
      renderMatches(event.data);
    };
    worker.onerror = () => {
      if (worker !== activeWorker) return;
      stopWorker();
      summary.textContent = 'Pattern could not run.';
      setStatus(status, 'The isolated matcher could not run this pattern.', 'error');
    };
    worker.postMessage({ pattern: pattern.value, flags: flags.value, text: text.value });
    timeoutId = window.setTimeout(() => {
      if (worker !== activeWorker) return;
      stopWorker();
      summary.textContent = 'Test stopped.';
      setStatus(status, 'Stopped after 500 ms. Try a simpler pattern or shorter text.', 'error');
    }, 500);
    setStatus(status, 'Testing in an isolated worker…');
  } catch {
    stopWorker();
    summary.textContent = 'Worker unavailable.';
    setStatus(status, 'This browser could not start the isolated matcher.', 'error');
  }
}

testButton.addEventListener('click', test);
document.getElementById('regex-example').addEventListener('click', () => {
  pattern.value = String.raw`\btool\b`;
  flags.value = 'gi';
  text.value = 'A small tool can make a repeated task easier. This tool runs locally.';
  test();
});
document.getElementById('clear-regex').addEventListener('click', () => {
  stopWorker();
  pattern.value = '';
  flags.value = '';
  text.value = '';
  summary.textContent = 'Matches will appear here.';
  matchesList.replaceChildren();
  setStatus(status, 'Pattern and text cleared.');
  pattern.focus();
});
