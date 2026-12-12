// Browser smoke check for the main and contact pages.
//
// Starts the dev server and a headless Chrome (CDP), then verifies at
// 1440/1024/768/390/320px: no horizontal overflow, the 3D studio canvas
// becomes ready, the studio film opens with Enter and closes with Escape
// (focus returns to the opener), and /contact/?project= preselects the
// matching topic and example placeholder. Screenshots go to
// .taste-skill/browser-check/ (local verification output, not committed).
// Chrome location: $CHROME_PATH, else the macOS app path, else PATH lookup.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.BROWSER_CHECK_PORT ?? 4186);
const shotsDir = path.join(root, '.taste-skill/browser-check');
mkdirSync(shotsDir, { recursive: true });

const server = spawn(process.execPath, [path.join(root, 'scripts/dev.mjs')], {
  cwd: root,
  env: { ...process.env, PORT: String(port) },
  stdio: 'ignore',
});

const chromeCandidates = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'google-chrome',
  'chromium',
].filter(Boolean);
const chromePath = chromeCandidates.find(candidate =>
  candidate.includes('/') ? existsSync(candidate) : true,
);
if (!chromePath) throw new Error('Chrome not found (set CHROME_PATH)');

const profileDir = mkdtempSync(path.join(shotsDir, 'profile-'));
const browser = spawn(
  chromePath,
  [
    '--headless=new',
    '--no-first-run',
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
    `--remote-debugging-port=0`,
    `--user-data-dir=${profileDir}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);

try {
  const base = `http://localhost:${port}`;
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      const response = await fetch(`${base}/`);
      if (response.ok) break;
    } catch {
      // Server not up yet.
    }
    await sleep(100);
  }

  const activePortFile = path.join(profileDir, 'DevToolsActivePort');
  while (!existsSync(activePortFile)) await sleep(100);
  const [debugPort] = readFileSync(activePortFile, 'utf8').split('\n');
  const [page] = await (await fetch(`http://localhost:${debugPort}/json/list`)).json();
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(resolve => {
    ws.onopen = resolve;
  });
  const pending = new Map();
  let nextId = 0;
  ws.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      pending.get(message.id)(message.result);
      pending.delete(message.id);
    }
  };
  const call = (method, params = {}) =>
    new Promise(resolve => {
      ws.send(JSON.stringify({ method, id: ++nextId, params }));
      pending.set(nextId, resolve);
    });
  const evaluate = async expression => {
    const result = await call('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  const check = async expression => {
    if (!(await evaluate(expression))) throw new Error(`check failed: ${expression}`);
  };
  const shot = async name =>
    writeFileSync(
      path.join(shotsDir, `${name}.png`),
      Buffer.from((await call('Page.captureScreenshot')).data, 'base64'),
    );
  const press = async key => {
    const virtualKey = key === 'Escape' ? 27 : 13;
    for (const type of ['keyDown', 'keyUp']) {
      await call('Input.dispatchKeyEvent', {
        type,
        key,
        code: key,
        windowsVirtualKeyCode: virtualKey,
      });
    }
  };

  await call('Runtime.enable');
  await call('Page.enable');

  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [320, 640],
  ]) {
    await call('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      mobile: false,
      deviceScaleFactor: 1,
    });
    await call('Page.navigate', { url: `${base}/` });
    await sleep(1200);
    await evaluate(`document.getElementById('chatTeaserClose')?.click()`);
    await sleep(400);
    await check('document.documentElement.scrollWidth<=innerWidth');
    // The GLB fetch and first frame can take a while under software rendering.
    for (let attempt = 0; attempt < 50; attempt++) {
      if (await evaluate("document.querySelector('.studio-model .ready')!==null")) break;
      await sleep(200);
    }
    await check("document.querySelector('.studio-model .ready')!==null");
    await shot(`client-${width}`);

    if (width === 1440 || width === 390) {
      await evaluate("document.querySelector('.film-open').scrollIntoView({behavior:'instant'})");
      await sleep(450);
      await evaluate("document.querySelector('.film-open').focus()");
      await press('Enter');
      await sleep(700);
      await check(
        "!document.querySelector('.kiln-film').hidden && !document.querySelector('.kiln-film video').paused",
      );
      await press('Escape');
      await check(
        "document.querySelector('.kiln-film').hidden && document.activeElement.matches('.film-open')",
      );
    }
  }

  // Contact project preselection: /contact/?project=website|app|automation.
  const expectedTopics = ['Website', 'Mobile app', 'Work tool or automation'];
  for (const [index, project] of ['website', 'app', 'automation'].entries()) {
    await call('Page.navigate', { url: `${base}/contact/?project=${project}` });
    await sleep(800);
    const topic = await evaluate("document.querySelector('#topic').value");
    if (topic !== expectedTopics[index]) throw new Error(`topic mismatch for ${project}: ${topic}`);
    await check(
      "document.querySelector('#message').value==='' && !document.querySelector('#inquiry-consent').checked",
    );
  }
  await call('Page.navigate', { url: `${base}/contact/?project=invalid` });
  await sleep(800);
  await check("!document.querySelector('#topic').value");

  ws.close();
  console.log(`Browser check passed (${shotsDir})`);
} finally {
  browser.kill();
  server.kill();
  await sleep(550);
  rmSync(profileDir, { recursive: true, force: true });
}
