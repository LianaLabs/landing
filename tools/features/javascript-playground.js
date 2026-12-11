import { setStatus } from '../shared/clipboard.js';

const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('javascript-input'));
const output = /** @type {HTMLElement} */ (document.getElementById('javascript-output'));
const status = /** @type {HTMLElement} */ (document.getElementById('javascript-status'));
const frame = /** @type {HTMLIFrameElement} */ (document.getElementById('javascript-sandbox'));
const runButton = /** @type {HTMLButtonElement} */ (document.getElementById('run-javascript'));
const resetButton = /** @type {HTMLButtonElement} */ (document.getElementById('reset-javascript'));

const sandboxDocument = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; worker-src blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; img-src 'none'; style-src 'none'">
  </head>
  <body>
    <script>
      let worker;
      let workerUrl;
      function stopWorker() {
        if (worker) worker.terminate();
        if (workerUrl) URL.revokeObjectURL(workerUrl);
        worker = null;
        workerUrl = null;
      }
      window.addEventListener('message', function(event) {
        if (event.source !== parent || !event.data || event.data.type !== 'run') return;
        stopWorker();
        const source = [
          'function format(value) {',
          '  if (typeof value === "string") return value;',
          '  try { return JSON.stringify(value, function(key, item) { return typeof item === "bigint" ? String(item) + "n" : item; }, 2) ?? String(value); }',
          '  catch { return String(value); }',
          '}',
          'function write(kind, values) { self.postMessage({ kind: kind, text: values.map(format).join(" ") }); }',
          'self.onmessage = async function(message) {',
          '  const report = function(kind) { return function() { write(kind, Array.from(arguments)); }; };',
          '  const safeConsole = { log: report("log"), info: report("log"), warn: report("warn"), error: report("error"), debug: report("log"), clear: function() { self.postMessage({ kind: "clear" }); } };',
          '  try {',
          '    const result = await new Function("console", "return (async function() {\\\\n" + String(message.data.code || "") + "\\\\n})()")(safeConsole);',
          '    if (result !== undefined) write("result", [result]);',
          '  } catch (error) { write("error", [error && error.stack ? error.stack : error]); }',
          '  self.postMessage({ kind: "done" });',
          '};'
        ].join('\\n');
        workerUrl = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
        worker = new Worker(workerUrl);
        const runId = event.data.runId;
        worker.onmessage = function(message) {
          parent.postMessage({ type: 'output', runId: runId, kind: message.data.kind, text: message.data.text || '' }, '*');
        };
        worker.onerror = function(error) {
          parent.postMessage({ type: 'output', runId: runId, kind: 'error', text: error.message || 'The script failed.' }, '*');
          parent.postMessage({ type: 'output', runId: runId, kind: 'done' }, '*');
          stopWorker();
        };
        worker.postMessage({ code: event.data.code });
      });
      window.addEventListener('pagehide', stopWorker);
      parent.postMessage({ type: 'ready' }, '*');
    </script>
  </body>
</html>`;

let ready = false;
let nextRunId = 0;
let activeRunId = 0;
let runTimer = 0;

function appendOutput(kind, text) {
  if (kind === 'clear') {
    output.textContent = '';
    return;
  }
  const prefix = kind === 'result' ? 'Result: ' : kind === 'warn' ? 'Warning: ' : '';
  const line = `${prefix}${text}`;
  output.textContent = output.textContent ? `${output.textContent}\n${line}` : line;
}

function initializeSandbox() {
  ready = false;
  runButton.disabled = true;
  frame.srcdoc = sandboxDocument;
}

window.addEventListener('message', event => {
  if (event.source !== frame.contentWindow || !event.data) return;
  if (event.data.type === 'ready') {
    ready = true;
    runButton.disabled = false;
    setStatus(status, 'Sandbox ready. Network requests are blocked.');
    return;
  }
  if (event.data.type !== 'output' || event.data.runId !== activeRunId) return;
  if (event.data.kind === 'done') {
    window.clearTimeout(runTimer);
    setStatus(status, 'Run complete.', 'success');
    return;
  }
  appendOutput(event.data.kind, String(event.data.text ?? ''));
});

runButton.addEventListener('click', () => {
  if (!ready) {
    setStatus(status, 'The sandbox is still starting.');
    return;
  }
  if (!input.value.trim()) {
    output.textContent = '';
    setStatus(status, 'Enter JavaScript to run.', 'error');
    input.focus();
    return;
  }
  activeRunId = ++nextRunId;
  output.textContent = '';
  runButton.disabled = true;
  setStatus(status, 'Running in an isolated worker…');
  frame.contentWindow.postMessage({ type: 'run', runId: activeRunId, code: input.value }, '*');
  runTimer = window.setTimeout(() => {
    if (activeRunId !== nextRunId) return;
    appendOutput('error', 'Execution stopped after 2 seconds.');
    setStatus(status, 'Execution timed out. The sandbox was restarted.', 'error');
    initializeSandbox();
  }, 2000);
});

resetButton.addEventListener('click', () => {
  window.clearTimeout(runTimer);
  activeRunId = ++nextRunId;
  output.textContent = 'Run output will appear here.';
  initializeSandbox();
  setStatus(status, 'Sandbox restarted.');
});

document.getElementById('load-javascript-example').addEventListener('click', () => {
  input.value = `const items = ["draft", "review", "publish"];
console.log("Tasks:", items.length);
console.log(items.map((item, index) => \`\${index + 1}. \${item}\`).join("\\n"));
return { ready: true, remaining: items.length };`;
  input.focus();
  setStatus(status, 'Example loaded.');
});

document.getElementById('clear-javascript').addEventListener('click', () => {
  input.value = '';
  input.focus();
  setStatus(status, 'Code cleared.');
});

initializeSandbox();
