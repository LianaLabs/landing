import { setStatus } from '../shared/clipboard.js';

const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('python-input'));
const output = /** @type {HTMLElement} */ (document.getElementById('python-output'));
const status = /** @type {HTMLElement} */ (document.getElementById('python-status'));
const frame = /** @type {HTMLIFrameElement} */ (document.getElementById('python-sandbox'));
const runButton = /** @type {HTMLButtonElement} */ (document.getElementById('run-python'));
const resetButton = /** @type {HTMLButtonElement} */ (document.getElementById('reset-python'));
const runtimeBases = [
  new URL('/vendor/pyodide/', window.location.href).href,
  new URL('/node_modules/pyodide/', window.location.href).href,
];
const MAX_OUTPUT_CHARACTERS = 100_000;

const sandboxDocument = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; img-src 'none'; style-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; worker-src blob:; connect-src 'self'">
  </head>
  <body>
    <script>
      const runtimeBases = ${JSON.stringify(runtimeBases)};
      let worker;
      let workerUrl;

      function stopWorker() {
        if (worker) worker.terminate();
        if (workerUrl) URL.revokeObjectURL(workerUrl);
        worker = null;
        workerUrl = null;
      }

      function startWorker() {
        stopWorker();
        const source = [
          'const runtimeBases = ' + JSON.stringify(runtimeBases) + ';',
          'const originalFetch = globalThis.fetch.bind(globalThis);',
          'globalThis.fetch = async function(resource, options) {',
          '  const response = await originalFetch(resource, options);',
          '  const url = typeof resource === "string" ? resource : resource?.url || resource?.href || "";',
          '  if (!url.split("?")[0].endsWith(".wasm") || response.headers.get("content-type") === "application/wasm") return response;',
          '  const headers = new Headers(response.headers);',
          '  headers.set("content-type", "application/wasm");',
          '  return new Response(await response.arrayBuffer(), { status: response.status, statusText: response.statusText, headers });',
          '};',
          'let pyodide;',
          'let loadError;',
          'for (const base of runtimeBases) {',
          '  for (const file of ["pyodide.mjs", "pyodide.js"]) {',
          '    const moduleUrl = new URL(file, base).href;',
          '    try {',
          '      const module = await import(moduleUrl);',
          '      const loader = module.loadPyodide || globalThis.loadPyodide;',
          '      if (!loader) throw new Error("The Pyodide loader export is missing.");',
          '      pyodide = await loader({ indexURL: new URL(".", moduleUrl).href });',
          '      break;',
          '    } catch (error) { loadError = error; }',
          '  }',
          '  if (pyodide) break;',
          '}',
          'if (!pyodide) throw new Error("The local Python runtime could not be loaded. " + String(loadError || ""));',
          'self.postMessage({ kind: "ready" });',
          'function format(value) {',
          '  if (value === undefined) return "";',
          '  if (value && typeof value.toJs === "function") {',
          '    const converted = value.toJs({ dict_converter: Object.fromEntries });',
          '    value.destroy();',
          '    value = converted;',
          '  }',
          '  if (typeof value === "string") return value;',
          '  try { return JSON.stringify(value, null, 2) ?? String(value); }',
          '  catch { return String(value); }',
          '}',
          'self.onmessage = async function(event) {',
          '  const runId = event.data.runId;',
          '  pyodide.setStdout({ batched: text => self.postMessage({ kind: "log", runId, text }) });',
          '  pyodide.setStderr({ batched: text => self.postMessage({ kind: "error", runId, text }) });',
          '  try {',
          '    const result = await pyodide.runPythonAsync(String(event.data.code || ""));',
          '    if (result !== undefined && result !== null) {',
          '      self.postMessage({ kind: "result", runId, text: format(result) });',
          '    }',
          '  } catch (error) {',
          '    self.postMessage({ kind: "error", runId, text: error && error.message ? error.message : String(error) });',
          '  }',
          '  self.postMessage({ kind: "done", runId });',
          '};'
        ].join("\\n");
        workerUrl = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
        worker = new Worker(workerUrl, { type: "module" });
        worker.onmessage = function(event) {
          const message = event.data || {};
          if (message.kind === "ready") {
            parent.postMessage({ type: "ready" }, "*");
          } else {
            parent.postMessage({
              type: "output",
              runId: message.runId,
              kind: message.kind,
              text: message.text || ""
            }, "*");
          }
        };
        worker.onerror = function(event) {
          parent.postMessage({
            type: "runtime-error",
            text: event.message || "The local Python runtime failed to start."
          }, "*");
          stopWorker();
        };
      }

      window.addEventListener("message", function(event) {
        if (event.source !== parent || !event.data) return;
        if (event.data.type === "run" && worker) {
          worker.postMessage({ runId: event.data.runId, code: event.data.code });
        } else if (event.data.type === "restart") {
          startWorker();
        }
      });
      window.addEventListener("pagehide", stopWorker);
      startWorker();
    </script>
  </body>
</html>`;

let ready = false;
let runtimeRequested = false;
let pendingCode = null;
let nextRunId = 0;
let activeRunId = 0;
let runTimer = 0;
let outputCharacters = 0;

function appendOutput(kind, text) {
  if (outputCharacters >= MAX_OUTPUT_CHARACTERS) return;
  const prefix = kind === 'result' ? 'Result: ' : kind === 'error' ? 'Error: ' : '';
  const line = `${prefix}${text}`.slice(0, MAX_OUTPUT_CHARACTERS - outputCharacters);
  output.textContent = output.textContent ? `${output.textContent}\n${line}` : line;
  outputCharacters += line.length;
}

function initializeSandbox() {
  ready = false;
  runtimeRequested = true;
  pendingCode = null;
  runButton.disabled = true;
  setStatus(status, 'Loading the local Python runtime…');
  frame.srcdoc = sandboxDocument;
}

function requestRuntime(code) {
  pendingCode = code;
  if (runtimeRequested) {
    setStatus(status, 'The local Python runtime is still loading.');
    return;
  }
  runtimeRequested = true;
  runButton.disabled = true;
  setStatus(status, 'Loading Python locally for the first run…');
  frame.srcdoc = sandboxDocument;
}

function runPython(code) {
  activeRunId = ++nextRunId;
  output.textContent = '';
  outputCharacters = 0;
  runButton.disabled = true;
  setStatus(status, 'Running Python in an isolated worker…');
  const runId = activeRunId;
  frame.contentWindow.postMessage({ type: 'run', runId, code }, '*');
  runTimer = window.setTimeout(() => {
    if (activeRunId !== runId) return;
    appendOutput('error', 'Execution stopped after 5 seconds.');
    activeRunId = ++nextRunId;
    ready = false;
    runButton.disabled = true;
    setStatus(status, 'Execution timed out. Restarting the Python worker…', 'error');
    frame.contentWindow.postMessage({ type: 'restart' }, '*');
  }, 5000);
}

window.addEventListener('message', event => {
  if (event.source !== frame.contentWindow || !event.data) return;
  if (event.data.type === 'ready') {
    ready = true;
    runtimeRequested = true;
    if (pendingCode !== null) {
      const code = pendingCode;
      pendingCode = null;
      runPython(code);
    } else {
      runButton.disabled = false;
      setStatus(status, 'Python is ready. External network connections are blocked.', 'success');
    }
    return;
  }
  if (event.data.type === 'runtime-error') {
    ready = false;
    runtimeRequested = false;
    pendingCode = null;
    runButton.disabled = false;
    appendOutput('error', String(event.data.text ?? 'Python could not start.'));
    setStatus(status, 'The local Python runtime could not start.', 'error');
    return;
  }
  if (event.data.type !== 'output' || event.data.runId !== activeRunId) return;
  if (event.data.kind === 'done') {
    window.clearTimeout(runTimer);
    runButton.disabled = false;
    setStatus(status, 'Python run complete.', 'success');
    return;
  }
  appendOutput(event.data.kind, String(event.data.text ?? ''));
});

runButton.addEventListener('click', () => {
  if (!input.value.trim()) {
    output.textContent = '';
    setStatus(status, 'Enter Python code to run.', 'error');
    input.focus();
    return;
  }
  if (!ready) requestRuntime(input.value);
  else runPython(input.value);
});

resetButton.addEventListener('click', () => {
  window.clearTimeout(runTimer);
  activeRunId = ++nextRunId;
  output.textContent = 'Run output will appear here.';
  outputCharacters = 0;
  initializeSandbox();
});

document.getElementById('load-python-example').addEventListener('click', () => {
  input.value = `tasks = ["draft", "review", "publish"]
print("Tasks:", len(tasks))
for index, task in enumerate(tasks, start=1):
    print(f"{index}. {task}")

{"ready": True, "remaining": len(tasks)}`;
  input.focus();
  setStatus(status, 'Example loaded.');
});

document.getElementById('clear-python').addEventListener('click', () => {
  input.value = '';
  input.focus();
  setStatus(status, 'Code cleared.');
});

runButton.disabled = false;
setStatus(status, 'The Python runtime loads locally when you run code.');
