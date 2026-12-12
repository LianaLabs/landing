import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const sourceDirectoryName = 'blog/articles';

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function unquote(value) {
  if (
    (value.startsWith("'") && value.endsWith("'")) ||
    (value.startsWith('"') && value.endsWith('"'))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

function parseFrontmatter(source, file) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/u);
  if (!match) throw new Error(`${file} is missing YAML frontmatter.`);

  const fields = Object.fromEntries(
    [...match[1].matchAll(/^([a-z_]+):\s*(.*?)\s*$/gimu)].map(([, key, value]) => [
      key,
      unquote(value),
    ]),
  );
  return { fields, markdown: source.slice(match[0].length) };
}

function inlineMarkdown(value) {
  let html = escapeHtml(value);
  html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\)/gu, (_, label, href) => {
    const external = href.startsWith('http');
    return `<a href="${href}"${external ? ' rel="noopener noreferrer" target="_blank"' : ''}>${label}</a>`;
  });
  html = html.replace(/`([^`]+)`/gu, '<code>$1</code>');
  html = html.replace(/\*\*(.+?)\*\*/gu, '<strong>$1</strong>');
  html = html.replace(/\*([^*]+)\*/gu, '<em>$1</em>');
  return html;
}

function tableCells(line) {
  return line
    .trim()
    .replace(/^\|/u, '')
    .replace(/\|$/u, '')
    .split('|')
    .map(cell => cell.trim());
}

function isBlockStart(line) {
  return (
    /^#{1,3}\s/u.test(line) ||
    /^[-*]\s/u.test(line) ||
    /^\d+\.\s/u.test(line) ||
    /^>\s?/u.test(line) ||
    /^\|/u.test(line)
  );
}

function renderMarkdown(markdown) {
  const sourceLines = markdown.split(/\r?\n/u);
  const firstHeading = sourceLines.findIndex(line => /^#\s/u.test(line));
  if (firstHeading >= 0) sourceLines.splice(firstHeading, 1);

  const sourceSection = sourceLines.findIndex(line =>
    /^### Sources and further reading\s*$/iu.test(line),
  );
  const lines = sourceSection < 0 ? sourceLines : sourceLines.slice(0, sourceSection);
  const html = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index].trim();
    if (!line) {
      index += 1;
      continue;
    }

    const heading = line.match(/^(#{2,3})\s+(.+)$/u);
    if (heading) {
      const level = heading[1].length;
      html.push(`<h${level}>${inlineMarkdown(heading[2])}</h${level}>`);
      index += 1;
      continue;
    }

    if (
      /^\|/u.test(line) &&
      index + 1 < lines.length &&
      /^\|[\s:|-]+\|?\s*$/u.test(lines[index + 1])
    ) {
      const headers = tableCells(line);
      index += 2;
      const rows = [];
      while (index < lines.length && /^\|/u.test(lines[index].trim())) {
        rows.push(tableCells(lines[index]));
        index += 1;
      }
      html.push(
        `<div class="blog-table-wrap" role="region" aria-label="Scrollable data table" tabindex="0"><table><thead><tr>${headers.map(cell => `<th scope="col">${inlineMarkdown(cell)}</th>`).join('')}</tr></thead><tbody>${rows
          .map(
            row =>
              `<tr>${headers.map((_, cellIndex) => `<td>${inlineMarkdown(row[cellIndex] ?? '')}</td>`).join('')}</tr>`,
          )
          .join('')}</tbody></table></div>`,
      );
      continue;
    }

    const listMarker = line.match(/^([-*]|\d+\.)\s+(.*)$/u);
    if (listMarker) {
      const ordered = /^\d/u.test(listMarker[1]);
      const tag = ordered ? 'ol' : 'ul';
      const items = [];
      while (index < lines.length) {
        const item = lines[index].trim().match(/^([-*]|\d+\.)\s+(.*)$/u);
        if (!item || /^\d/u.test(item[1]) !== ordered) break;
        items.push(`<li>${inlineMarkdown(item[2])}</li>`);
        index += 1;
      }
      html.push(`<${tag}>${items.join('')}</${tag}>`);
      continue;
    }

    if (/^>\s?/u.test(line)) {
      const quote = [];
      while (index < lines.length && /^>\s?/u.test(lines[index].trim())) {
        quote.push(lines[index].trim().replace(/^>\s?/u, ''));
        index += 1;
      }
      html.push(`<blockquote><p>${inlineMarkdown(quote.join(' '))}</p></blockquote>`);
      continue;
    }

    const paragraph = [line];
    index += 1;
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index].trim())) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    html.push(`<p>${inlineMarkdown(paragraph.join(' '))}</p>`);
  }

  return html.join('\n          ');
}

function renderSources(sources) {
  if (!Array.isArray(sources) || sources.length === 0) {
    throw new Error('Every published blog post must list at least one source.');
  }
  return sources
    .map(
      source =>
        `            <li><a href="${escapeHtml(source.url)}" rel="noopener noreferrer" target="_blank">${escapeHtml(source.title)}</a></li>`,
    )
    .join('\n');
}

function replaceRegion(html, startMarker, endMarker, replacement, label) {
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker, start);
  if (start < 0 || end < 0) throw new Error(`Could not locate ${label} in the article template.`);
  return `${html.slice(0, start)}${replacement}${html.slice(end + endMarker.length)}`;
}

function replaceAll(html, before, after) {
  if (!html.includes(before)) throw new Error(`Could not find template text: ${before}`);
  return html.split(before).join(after);
}

function formatDate(value) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(`${value}T00:00:00Z`));
}

/**
 * Render published Markdown articles into static pages before SEO files are generated.
 * @param {string} projectRoot
 * @param {string} outputDirectory
 */
export async function renderBlogPosts(projectRoot, outputDirectory) {
  const contentDirectory = path.join(projectRoot, sourceDirectoryName);
  const files = (await readdir(contentDirectory)).filter(file => file.endsWith('.md'));
  const posts = JSON.parse(await readFile(path.join(projectRoot, 'blog/posts.json'), 'utf8'));
  const template = await readFile(
    path.join(projectRoot, 'blog/browser-native-document-tools/index.html'),
    'utf8',
  );
  const outputSlugs = [];

  for (const file of files) {
    const { fields, markdown } = parseFrontmatter(
      await readFile(path.join(contentDirectory, file), 'utf8'),
      file,
    );
    if (fields.status !== 'published') throw new Error(`${file} is not marked as published.`);

    const post = posts.find(item => item.slug === fields.slug);
    if (!post) throw new Error(`${file} has no matching entry in blog/posts.json.`);
    for (const field of ['title', 'slug', 'category', 'description']) {
      if (fields[field] !== post[field]) {
        throw new Error(`${file} ${field} does not match its blog/posts.json metadata.`);
      }
    }
    if (!post.image || !post.imageAlt) {
      throw new Error(`${file} must define an article image and descriptive alt text.`);
    }

    let page = template;
    page = replaceAll(page, 'A browser-native path from Office file to readable text', post.title);
    page = replaceAll(
      page,
      'Modern browser APIs make local document workflows more practical, but compression is only one part of safe file handling.',
      post.description,
    );
    // The template's visible deck wraps that sentence across lines, so the single-line
    // replaceAll above only reaches the meta tags. Match the wrapped form too.
    page = page.replace(
      /Modern browser APIs make local document workflows more practical, but compression is\s+only one part of safe file handling\./u,
      () => escapeHtml(post.description),
    );
    page = replaceAll(page, 'Browser platform', post.category);
    page = replaceAll(page, 'browser-native-document-tools', post.slug);
    // The template is the browser-native article page, whose own redistributed date is
    // 2026-10-21 (see blog/posts.json); replace its template dates per rendered post.
    page = replaceAll(page, '2026-10-21', post.datePublished);
    page = replaceAll(page, 'October 21, 2026', formatDate(post.datePublished));
    page = replaceAll(page, '4 min read', `${post.readingMinutes} min read`);
    page = replaceAll(page, 'Skip to word counter', 'Skip to article');

    const featureImage = `<figure class="blog-feature-image">\n          <img\n            src="${escapeHtml(post.image)}"\n            alt="${escapeHtml(post.imageAlt)}"\n            width="1600"\n            height="900"\n            fetchpriority="high"\n          />\n        </figure>`;
    page = replaceRegion(
      page,
      '<figure class="blog-feature-image">',
      '</figure>',
      featureImage,
      'article image',
    );
    const socialImage = post.image.endsWith('.svg') ? '/og-image.webp' : post.image;
    page = replaceAll(page, 'content="/og-image.webp"', `content="${escapeHtml(socialImage)}"`);

    page = replaceRegion(
      page,
      '<div class="blog-article-content">',
      '</div>',
      `<div class="blog-article-content">\n          ${renderMarkdown(markdown)}\n        </div>`,
      'article content',
    );
    const sourceAside = page.indexOf('<aside class="blog-sources"');
    if (sourceAside < 0)
      throw new Error('Could not locate the source list in the article template.');
    const sourceListStart = page.indexOf('<ul>', sourceAside);
    const sourceListEnd = page.indexOf('</ul>', sourceListStart);
    if (sourceListStart < 0 || sourceListEnd < 0) {
      throw new Error('Could not locate the source list in the article template.');
    }
    page = `${page.slice(0, sourceListStart)}<ul>\n${renderSources(post.sources)}\n          </ul>${page.slice(sourceListEnd + '</ul>'.length)}`;

    const outputPath = path.join(outputDirectory, 'blog', post.slug, 'index.html');
    await mkdir(path.dirname(outputPath), { recursive: true });
    await writeFile(outputPath, page);
    outputSlugs.push(post.slug);
  }

  return outputSlugs;
}
