import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { businessInfoToClassicScript } from './business-info.mjs';
import { expandSiteFooter } from './site-footer.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const preferredPort = Number(process.env.PORT ?? 4173);
const maxPortAttempts = 10;

const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
  '.zip': 'application/zip',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

function resolvePath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);
  const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const vendorFiles = {
    'vendor/bwip-js.min.js': 'node_modules/bwip-js/dist/bwip-js-min.js',
    'vendor/bwip-js.LICENSE': 'node_modules/bwip-js/LICENSE',
    'vendor/pyodide/pyodide.mjs': 'node_modules/pyodide/pyodide.mjs',
    'vendor/pyodide/pyodide.asm.js': 'node_modules/pyodide/pyodide.asm.js',
    'vendor/pyodide/pyodide.asm.wasm': 'node_modules/pyodide/pyodide.asm.wasm',
    'vendor/pyodide/python_stdlib.zip': 'node_modules/pyodide/python_stdlib.zip',
    'vendor/pyodide/pyodide-lock.json': 'node_modules/pyodide/pyodide-lock.json',
    'vendor/pyodide/pyodide.LICENSE': 'tools/licenses/Pyodide-MPL-2.0.txt',
  };
  const target = path.resolve(root, vendorFiles[relative] ?? relative);
  if (target !== root && !target.startsWith(root + path.sep)) return null;
  return target;
}

async function handleRequest(req, res) {
  try {
    if ((req.url ?? '').split('?')[0] === '/business-info.js') {
      const source = await readFile(path.join(root, 'business-info.ts'), 'utf8');
      const body = Buffer.from(businessInfoToClassicScript(source));
      res.writeHead(200, {
        'Content-Type': 'text/javascript; charset=utf-8',
        'Cache-Control': 'no-store',
        'Content-Length': body.length,
      });
      res.end(body);
      return;
    }
    let target = resolvePath(req.url ?? '/');
    if (!target) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Forbidden');
      return;
    }
    let info = await stat(target).catch(() => null);
    if (info?.isDirectory()) {
      target = path.join(target, 'index.html');
      info = await stat(target).catch(() => null);
    }
    if (!info?.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
      return;
    }
    let body = await readFile(target);
    if (path.extname(target) === '.html') {
      body = Buffer.from(expandSiteFooter(body.toString('utf8')));
    }
    const headers = {
      'Content-Type': contentTypes[path.extname(target)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
      'Accept-Ranges': 'bytes',
    };
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
    if (range) {
      const start = range[1] ? Number(range[1]) : 0;
      const end = range[2] ? Number(range[2]) : body.length - 1;
      const safeStart = Math.min(start, body.length - 1);
      const safeEnd = Math.max(safeStart, Math.min(end, body.length - 1));
      const chunk = body.subarray(safeStart, safeEnd + 1);
      res.writeHead(206, {
        ...headers,
        'Content-Range': `bytes ${safeStart}-${safeEnd}/${body.length}`,
        'Content-Length': chunk.length,
      });
      res.end(chunk);
      return;
    }
    res.writeHead(200, { ...headers, 'Content-Length': body.length });
    res.end(body);
  } catch {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Server error');
  }
}

function tryListen(port, attempt) {
  const server = createServer(handleRequest);
  server.once('error', error => {
    if (error.code === 'EADDRINUSE' && attempt < maxPortAttempts - 1) {
      tryListen(port + 1, attempt + 1);
    } else {
      console.error(error);
      process.exit(1);
    }
  });
  server.listen(port, () => {
    console.log(`Liana Labs dev server: http://localhost:${port}`);
  });
}

tryListen(preferredPort, 0);
