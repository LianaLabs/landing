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
      let html = expandSiteFooter(body.toString('utf8'));
      // Local-only board test data: the dev server always serves the request
      // board with a 45-post mock so pagination renders can be inspected in a
      // real browser tab at the plain /tools/requests/ URL. Skipped when the
      // check-board harness already installed its own mock (window.board).
      // Never active in the built site (dist).
      const requestPath = (req.url ?? '').split('?')[0];
      if (requestPath.includes('/tools/requests')) {
        const testDataScript = [
          '<script>',
          'if(!globalThis.board){',
          "var posts=Array.from({length:45},function(_,i){return{id:String(i+1),title:'Request '+(i+1)+': sample tool idea '+(i+1),body:'Sample body used only for local pagination verification. Ignore this text.',status:i%9===0?'done':i%5===0?'planned':'reviewing',tool_url:i%9===0?'https://lianalabs.org/tools/':'',author_name:'Tester '+(i+1),created_at:'2026-12-01T00:00:00Z',tool_request_empathy:[{count:i%7}],tool_request_replies:[{count:i%4}]};});",
          'var originalFetch=window.fetch.bind(window);',
          'window.fetch=async function(input,init){',
          'var url=new URL(String(input),location.href);',
          "if(!url.pathname.endsWith('/public-content'))return originalFetch(input,init);",
          'var data=init&&init.body?JSON.parse(init.body):Object.fromEntries(url.searchParams);',
          "if(data.action==='board_list'){",
          "var limit=parseInt(String(data.limit||'20'),10)||20;",
          "var offset=parseInt(String(data.offset||'0'),10)||0;",
          "var term=String(data.q||'').trim().toLowerCase();",
          "var filtered=term?posts.filter(function(p){return (p.title+' '+p.body+' '+p.author_name).toLowerCase().includes(term);}):posts;",
          'return Response.json({requests:filtered.slice(offset,offset+limit),total:filtered.length,limit:limit,offset:offset});}',
          "if(data.action==='board_thread'){",
          'var post=posts.find(function(p){return p.id===data.id;});',
          "return Response.json({request:Object.assign({},post,{tool_request_replies:[{id:'r1',author_name:'Replier',body:'Sample reply.',created_at:'2026-12-02T00:00:00Z'}]})});}",
          "return Response.json({error:'mock_only'},{status:400});};",
          "document.addEventListener('DOMContentLoaded',function(){var b=document.createElement('div');b.textContent='Local test data: 45 mock requests (not production)';b.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:12px;z-index:999;background:#23382e;color:#faf8f1;padding:8px 14px;border-radius:4px;font:13px sans-serif';document.body.append(b);});",
          '}',
          '</script>',
        ].join('\n');
        html = html.replace('</head>', `${testDataScript}</head>`);
      }
      body = Buffer.from(html);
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
