import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { businessInfoToClassicScript } from './business-info.mjs';
import { expandSiteFooter } from './site-footer.mjs';
import { generateSeoFiles } from './generate-seo.mjs';
import { renderBlogPosts } from './render-blog-posts.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
// Root JS is copied only for the site's own scripts; tooling configs
// (eslint.config.js, ...) must not leak into the deployable output.
const siteFilePattern = /\.(?:css|glb|html|ico|mp4|pdf|png|webmanifest|webp)$/;
const siteScripts = new Set([
  'studio.js',
  'studio-scene.js',
  'chat.js',
  'service-data.js',
  'supabase-client.js',
  'public-cache.js',
]);

async function exists(target) {
  try {
    await stat(target);
    return true;
  } catch {
    return false;
  }
}

async function collectHtml(dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await collectHtml(fullPath)));
    else if (entry.name.endsWith('.html')) found.push(fullPath);
  }
  return found;
}

async function countFiles(dir) {
  let count = 0;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) count += await countFiles(fullPath);
    else count += 1;
  }
  return count;
}

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

let copied = 0;
for (const entry of await readdir(root, { withFileTypes: true })) {
  if (entry.isFile() && (siteFilePattern.test(entry.name) || siteScripts.has(entry.name))) {
    await cp(path.join(root, entry.name), path.join(dist, entry.name));
    copied += 1;
  }
}

const contactDir = path.join(root, 'contact');
if (await exists(contactDir)) {
  await cp(contactDir, path.join(dist, 'contact'), { recursive: true });
  copied += (await readdir(path.join(dist, 'contact'))).length;
}

const toolsDir = path.join(root, 'tools');
if (await exists(toolsDir)) {
  await cp(toolsDir, path.join(dist, 'tools'), { recursive: true });
  copied += await countFiles(path.join(dist, 'tools'));
}

const barcodeVendorDir = path.join(dist, 'vendor');
const barcodeLibrary = path.join(root, 'node_modules/bwip-js/dist/bwip-js-min.js');
const barcodeLicense = path.join(root, 'node_modules/bwip-js/LICENSE');
if (!(await exists(barcodeLibrary)) || !(await exists(barcodeLicense))) {
  throw new Error('Install project dependencies before building the barcode generator.');
}
await mkdir(barcodeVendorDir, { recursive: true });
await cp(barcodeLibrary, path.join(barcodeVendorDir, 'bwip-js.min.js'));
await cp(barcodeLicense, path.join(barcodeVendorDir, 'bwip-js.LICENSE'));
const pyodideSourceDir = path.join(root, 'node_modules/pyodide');
const pyodideVendorDir = path.join(barcodeVendorDir, 'pyodide');
const pyodideFiles = [
  'pyodide.mjs',
  'pyodide.asm.js',
  'pyodide.asm.wasm',
  'python_stdlib.zip',
  'pyodide-lock.json',
];
const pyodideLicense = path.join(root, 'tools/licenses/Pyodide-MPL-2.0.txt');
if (
  !(await exists(pyodideLicense)) ||
  !(await Promise.all(pyodideFiles.map(file => exists(path.join(pyodideSourceDir, file)))).then(
    results => results.every(Boolean),
  ))
) {
  throw new Error('Install project dependencies before building the Python playground.');
}
await mkdir(pyodideVendorDir, { recursive: true });
for (const file of pyodideFiles) {
  await cp(path.join(pyodideSourceDir, file), path.join(pyodideVendorDir, file));
}
await cp(pyodideLicense, path.join(pyodideVendorDir, 'pyodide.LICENSE'));
copied += 2 + pyodideFiles.length + 1;

const blogDir = path.join(root, 'blog');
if (await exists(blogDir)) {
  await cp(blogDir, path.join(dist, 'blog'), { recursive: true });
  for (const authoringDirectory of ['drafts', 'articles']) {
    await rm(path.join(dist, 'blog', authoringDirectory), { recursive: true, force: true });
  }
  copied += await countFiles(path.join(dist, 'blog'));
  copied += (await renderBlogPosts(root, dist)).length;
}

const legalDir = path.join(root, 'legal');
if (await exists(legalDir)) {
  await cp(legalDir, path.join(dist, 'legal'), { recursive: true });
  copied += await countFiles(path.join(dist, 'legal'));
}

const businessInfoSource = await readFile(path.join(root, 'business-info.ts'), 'utf8');
await writeFile(
  path.join(dist, 'business-info.js'),
  businessInfoToClassicScript(businessInfoSource),
);
copied += 1;

// The model is fetched by script, outside the HTML link check below.
for (const required of ['index.html', 'studio.glb']) {
  if (!(await exists(path.join(dist, required)))) {
    throw new Error(`dist/${required} is missing after build`);
  }
}

// Pages carry a site-footer placeholder; expand the common footer component
// here (single source: scripts/site-footer.mjs) before SEO/link checks.
for (const htmlFile of await collectHtml(dist)) {
  const html = await readFile(htmlFile, 'utf8');
  if (!html.includes('<!-- site-footer')) continue;
  await writeFile(htmlFile, expandSiteFooter(html));
}

const seoResult = await generateSeoFiles(root, dist);
copied += seoResult.files;

// Fail the build when an HTML src/href points at a file that was not copied.
const errors = [];
for (const htmlFile of await collectHtml(dist)) {
  const html = await readFile(htmlFile, 'utf8');
  for (const match of html.matchAll(/(?:src|href)="([^"]*)"/g)) {
    const ref = match[1].split('#')[0].split('?')[0];
    if (!ref || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(ref)) continue;
    const target = ref.startsWith('/')
      ? path.join(dist, ref)
      : path.resolve(path.dirname(htmlFile), ref);
    let found = false;
    for (const candidate of [target, path.join(target, 'index.html')]) {
      if (await exists(candidate)) {
        found = true;
        break;
      }
    }
    if (!found) {
      errors.push(`${path.relative(dist, htmlFile)}: broken reference "${match[1]}"`);
    }
  }
}

if (errors.length > 0) {
  for (const error of errors) console.error(error);
  throw new Error(`Build failed: ${errors.length} broken reference(s)`);
}

console.log(
  `Built ${copied} file(s) into dist/ (SEO: ${seoResult.pages} pages, ${seoResult.posts} blog posts).`,
);
