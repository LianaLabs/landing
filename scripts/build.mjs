import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { businessInfoToClassicScript } from './business-info.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
// Root JS is copied only for the site's own scripts; tooling configs
// (eslint.config.js, ...) must not leak into the deployable output.
const siteFilePattern = /\.(?:css|html|mp4|pdf|png|webp)$/;
const siteScripts = new Set(['studio.js', 'chat.js']);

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

const businessInfoSource = await readFile(path.join(root, 'business-info.ts'), 'utf8');
await writeFile(
  path.join(dist, 'business-info.js'),
  businessInfoToClassicScript(businessInfoSource),
);
copied += 1;

if (!(await exists(path.join(dist, 'index.html')))) {
  throw new Error('dist/index.html is missing after build');
}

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

console.log(`Built ${copied} file(s) into dist/`);
