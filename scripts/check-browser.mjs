// Browser smoke check for the main and contact pages.
//
// Starts the dev server and a headless Chrome (CDP), then verifies at
// 1440/1024/768/390/320px: no horizontal overflow, the 3D studio canvas
// becomes ready, the studio film opens with Enter and closes with Escape
// (focus returns to the opener), and /contact/?project= preselects the
// matching topic and example placeholder. Screenshots go to
// .taste-skill/browser-check/ (local verification output, not committed).
// Chrome location: $CHROME_PATH, else the macOS app path, else PATH lookup.
import { checkBoard } from './check-board.mjs';
import { checkConsultation } from './check-consultation.mjs';
import { spawn } from 'node:child_process';
import {
  accessSync,
  constants,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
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
  'chromium-browser',
].filter(Boolean);

// Resolve bare names against PATH so a machine with only `chromium` does
// not fail with ENOENT on a guessed `google-chrome` (Codex P2 on PR #9).
function resolveChromeCandidates(candidates) {
  const resolved = [];
  const pathDirs = (process.env.PATH ?? '').split(path.delimiter).filter(Boolean);
  for (const candidate of candidates) {
    if (candidate.includes('/')) {
      if (existsSync(candidate)) resolved.push(candidate);
      continue;
    }
    for (const dir of pathDirs) {
      const fullPath = path.join(dir, candidate);
      try {
        accessSync(fullPath, constants.X_OK);
        resolved.push(fullPath);
        break;
      } catch {
        // Not in this PATH entry; keep looking.
      }
    }
  }
  return [...new Set(resolved)];
}

const chromePaths = resolveChromeCandidates(chromeCandidates);
if (chromePaths.length === 0) throw new Error('Chrome not found (set CHROME_PATH)');

const profileDir = mkdtempSync(path.join(shotsDir, 'profile-'));
async function launchBrowser(candidatePaths) {
  const args = [
    '--headless=new',
    '--no-first-run',
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
    '--remote-debugging-port=0',
    `--user-data-dir=${profileDir}`,
    'about:blank',
  ];
  let lastError = null;
  for (const candidatePath of candidatePaths) {
    const proc = spawn(candidatePath, args, { stdio: 'ignore' });
    try {
      await new Promise((resolve, reject) => {
        proc.once('spawn', resolve);
        proc.once('error', reject);
      });
      return proc;
    } catch (error) {
      lastError = error;
      proc.kill();
    }
  }
  throw lastError ?? new Error('Chrome launch failed');
}
const browser = await launchBrowser(chromePaths);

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
        text: type === 'keyDown' && key === 'Enter' ? '\r' : '',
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

  await call('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
  });
  await call('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    mobile: false,
    deviceScaleFactor: 1,
  });
  await check("getComputedStyle(document.querySelector('.studio-intro')).position==='relative'");
  await evaluate(
    "document.querySelector('.studio-model canvas').dispatchEvent(new Event('webglcontextlost'))",
  );
  await check(`!document.querySelector('.studio-model .ready') &&
    document.querySelector('.studio-model img').naturalWidth>0 &&
    getComputedStyle(document.querySelector('.studio-model img')).opacity==='1' &&
    document.querySelectorAll('.work-jump a[href^="#"]').length===3`);
  await call('Emulation.setEmulatedMedia', { features: [] });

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
  // Contact is a web submission now: no mailto anywhere on the page.
  await check('document.querySelectorAll(\'a[href^="mailto:"]\').length===0');
  await check(
    "document.querySelector('#contact-form')?.getAttribute('action')!=='mailto:boyd@lianalabs.org'",
  );

  // Exercise a failed contact delivery and an explicit retry without sending mail.
  await evaluate(`
    window.contactCalls = [];
    window.fetch = async (_, init) => {
      contactCalls.push(JSON.parse(init.body));
      return contactCalls.length === 1
        ? Response.json({error:'mail_failed'}, {status:502})
        : Response.json({emailed:true});
    };
    const contact = document.querySelector('#contact-form');
    contact.querySelector('#topic').selectedIndex=1;
    contact.querySelector('#sender').value='Test';
    contact.querySelector('#reply').value='contact@example.com';
    contact.querySelector('#message').value='Please build a site.';
    contact.querySelectorAll('input[type=checkbox]').forEach(box=>{box.checked=true});
    contact.requestSubmit();
    contact.requestSubmit();
  `);
  await check(`contactCalls.length===1 && document.querySelector('#message').value==='Please build a site.' &&
    document.querySelector('.inquiry-status').textContent.includes('failed')`);
  await evaluate("document.querySelector('#contact-form').requestSubmit()");
  await check(`contactCalls.length===2 && contactCalls[0].clientSubmissionId===contactCalls[1].clientSubmissionId &&
    document.querySelector('.inquiry-status').textContent.includes('received') && !document.querySelector('#message').value`);

  // Guided consultation (chat off-line path): backend chat-inbox is mocked
  // to 503 so the flow stays local and submit fails with contents kept.
  await call('Page.navigate', { url: `${base}/` });
  await sleep(1500);
  await evaluate(`document.getElementById('chatTeaserClose')?.click()`);
  await evaluate(`
    window.__chatCalls = 0;
    const originalFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.url;
      if (String(url).includes('chat-inbox')) {
        window.__chatCalls += 1;
        return new Response(JSON.stringify({ error: 'service_unavailable' }), { status: 503, headers: { 'Content-Type': 'application/json' } });
      }
      return originalFetch(input, init);
    };
  `);
  await evaluate("document.getElementById('chatFab').click()");
  await sleep(400);
  // Uniform restore guidance is shown before any email is entered.
  await check(
    "/Load a previous consultation/.test(document.getElementById('chatFlow').textContent)",
  );
  await evaluate(`
    document.getElementById('chatFlowEmail').value = 'tester@example.com';
  `);
  await evaluate(
    "[...document.querySelectorAll('#chatFlow input[type=checkbox]')].forEach(box => { box.checked = true; });",
  );
  await evaluate("document.querySelector('#chatFlow form').requestSubmit()");
  await sleep(500);
  await check("/한국어/.test(document.getElementById('chatFlow').textContent)");
  await evaluate(`
    [...document.querySelectorAll('#chatFlow .flow-option')].find(b => b.textContent.includes('한국어')).click();
  `);
  await sleep(400);
  await check("/유료 맞춤 업무 도구/.test(document.getElementById('chatFlow').textContent)");
  await evaluate(`
    [...document.querySelectorAll('#chatFlow .flow-option')].find(b => b.textContent.includes('유료 맞춤')).click();
  `);
  await sleep(400);
  await check("/아직 모르겠어요/.test(document.getElementById('chatFlow').textContent)");
  await evaluate(`
    [...document.querySelectorAll('#chatFlow .flow-option')].find(b => b.textContent.includes('아직 모르겠어요')).click();
  `);
  await sleep(400);
  await evaluate("document.querySelectorAll('#chatFlow .flow-option')[0].click()");
  await sleep(400);
  await check("/Liana Labs로 보내기/.test(document.getElementById('chatFlow').textContent)");
  await check("/tester@example.com/.test(document.getElementById('chatFlow').textContent)");
  await evaluate("document.querySelector('#chatFlow form').requestSubmit()");
  await sleep(900);
  await check("/보내지 못했어요/.test(document.getElementById('chatFlow').textContent)");
  await check("/tester@example.com/.test(document.getElementById('chatFlow').textContent)");
  await check('window.__chatCalls>0');
  await check(`document.querySelectorAll('[data-service-scope]').length===5 &&
    [...document.querySelectorAll('[data-service-price]')].every(p=>p.textContent.includes('direct consultation'))`);

  const browserChecks = { call, evaluate, check, shot, press, base, sleep };
  await checkConsultation(browserChecks);
  await checkBoard(browserChecks);

  ws.close();
  console.log(`Browser check passed (${shotsDir})`);
} finally {
  browser.kill();
  server.kill();
  await sleep(550);
  rmSync(profileDir, { recursive: true, force: true });
}
