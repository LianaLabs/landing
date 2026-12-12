import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function xmlEscape(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function normalizeOrigin(value) {
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol)) {
    throw new Error('SITE_ORIGIN must use HTTP or HTTPS.');
  }
  return url.origin;
}

function decodeHtml(value) {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>');
}

function textFromMeta(html, property, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  const match = html.match(
    new RegExp(`<meta\\s+${property}=["']${escaped}["']\\s+content=["']([^"']*)["'][^>]*>`, 'iu'),
  );
  return match?.[1] ? decodeHtml(match[1]) : '';
}

function upsertMeta(html, attribute, name, content) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  const pattern = new RegExp(`<meta\\s+${attribute}=["']${escaped}["'][^>]*>`, 'iu');
  const tag = `<meta ${attribute}="${name}" content="${xmlEscape(content)}" />`;
  return pattern.test(html)
    ? html.replace(pattern, tag)
    : html.replace('</head>', `    ${tag}\n  </head>`);
}

function upsertLink(html, rel, href, attributes = '') {
  const pattern = new RegExp(`<link\\s+rel=["']${rel}["'][^>]*>`, 'iu');
  const tag = `<link rel="${rel}" href="${href}"${attributes} />`;
  return pattern.test(html)
    ? html.replace(pattern, tag)
    : html.replace('</head>', `    ${tag}\n  </head>`);
}

const iconLinkBlock = [
  '<link rel="icon" href="/favicon.ico" sizes="any" />',
  '<link rel="icon" type="image/png" sizes="16x16" href="/liana-symbol-16.png" />',
  '<link rel="icon" type="image/png" sizes="32x32" href="/liana-symbol-32.png" />',
  '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />',
  '<link rel="manifest" href="/site.webmanifest" />',
].join('\n    ');

function upsertIconLinks(html) {
  if (html.includes('href="/favicon.ico"')) return html;
  const existing = /(<link\s+rel=["'](?:apple-touch-icon|icon|manifest)["'][^>]*>\s*)+/iu;
  return existing.test(html)
    ? html.replace(existing, `${iconLinkBlock}\n    `)
    : html.replace('</head>', `    ${iconLinkBlock}\n  </head>`);
}

function publicHtmlPath(dist, route) {
  return route === '/'
    ? path.join(dist, 'index.html')
    : path.join(dist, route.slice(1), 'index.html');
}

async function readOptionalJson(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

function formatRssDate(value) {
  const date = new Date(`${value}T12:00:00Z`);
  return date.toUTCString();
}

function todayInTimezone(timeZone) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function enhancePage(html, route, origin, config) {
  const title = decodeHtml(
    html.match(/<title>([\s\S]*?)<\/title>/iu)?.[1]?.trim() ?? config.siteName,
  );
  const description =
    textFromMeta(html, 'name', 'description') ||
    `${config.siteName} notes, services, and browser tools.`;
  const image = new URL(textFromMeta(html, 'property', 'og:image') || '/og-image.webp', origin)
    .href;
  const canonical = `${origin}${route}`;

  let result = html
    .replaceAll(config.publicOrigin, origin)
    .replace(
      /<link\s+rel=["']canonical["'][^>]*>/iu,
      `<link rel="canonical" href="${canonical}" />`,
    );
  if (!/<link\s+rel=["']canonical["']/iu.test(result)) {
    result = result.replace(
      '</head>',
      `    <link rel="canonical" href="${canonical}" />\n  </head>`,
    );
  }

  result = upsertIconLinks(result);
  result = upsertMeta(result, 'name', 'theme-color', '#faf8f1');
  result = upsertMeta(result, 'name', 'content-language', config.language);
  result = upsertMeta(result, 'name', 'geo.region', config.geo.region);
  result = upsertMeta(result, 'name', 'geo.placename', config.geo.placename);
  result = upsertMeta(result, 'property', 'og:title', title);
  result = upsertMeta(result, 'property', 'og:description', description);
  result = upsertMeta(result, 'property', 'og:url', canonical);
  result = upsertMeta(result, 'property', 'og:image', image);
  result = upsertMeta(result, 'property', 'og:locale', config.locale);
  result = upsertMeta(result, 'property', 'og:site_name', config.siteName);
  result = upsertMeta(result, 'name', 'twitter:card', 'summary_large_image');
  result = upsertMeta(result, 'name', 'twitter:title', title);
  result = upsertMeta(result, 'name', 'twitter:description', description);
  result = upsertMeta(result, 'name', 'twitter:image', image);
  result = upsertLink(
    result,
    'alternate',
    '/feed.xml',
    ' type="application/rss+xml" title="Liana Labs Blog RSS"',
  );
  if (!result.includes('href="/legal/"')) {
    result = result.replace(
      /(<nav class="site-footer-links"[^>]*>[\s\S]*?)(<\/nav>)/u,
      '$1<a href="/legal/">Terms &amp; Privacy</a>$2',
    );
  }

  if (!result.includes('id="site-structured-data"')) {
    const organizationId = `${origin}/#organization`;
    const websiteId = `${origin}/#website`;
    const graph = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Organization',
          '@id': organizationId,
          name: config.siteName,
          url: origin,
          logo: {
            '@type': 'ImageObject',
            url: `${origin}/liana-symbol-512.png`,
            width: 512,
            height: 512,
          },
          email: config.organization.email,
          address: {
            '@type': 'PostalAddress',
            streetAddress: config.organization.streetAddress,
            addressLocality: config.organization.addressLocality,
            addressRegion: config.organization.addressRegion,
            addressCountry: config.organization.addressCountry,
          },
        },
        {
          '@type': 'WebSite',
          '@id': websiteId,
          url: origin,
          name: config.siteName,
          inLanguage: config.language,
          publisher: { '@id': organizationId },
        },
      ],
    };
    result = result.replace(
      '</head>',
      `    <script id="site-structured-data" type="application/ld+json">${JSON.stringify(graph)}</script>\n  </head>`,
    );
  }
  return result;
}

/**
 * Generate deployment SEO files and enrich public HTML in the build directory.
 * @param {string} projectRoot
 * @param {string} outputDirectory
 */
export async function generateSeoFiles(
  projectRoot = root,
  outputDirectory = path.join(root, 'dist'),
) {
  const config = JSON.parse(await readFile(path.join(projectRoot, 'site.config.json'), 'utf8'));
  const origin = normalizeOrigin(process.env.SITE_ORIGIN || config.publicOrigin);
  const tools = await readOptionalJson(path.join(projectRoot, 'tools/catalog.json'));
  const posts = await readOptionalJson(path.join(projectRoot, 'blog/posts.json'));
  const today = todayInTimezone(config.editorial.timezone);
  const publishedPosts = posts
    .filter(post => post.status !== 'draft' && post.datePublished <= today)
    .sort((left, right) => right.datePublished.localeCompare(left.datePublished));

  const routes = new Map([
    ['/', '2026-12-11'],
    ['/contact/', '2026-12-11'],
    ['/legal/', '2026-12-11'],
    ['/tools/', '2026-12-11'],
    ['/tools/requests/', '2026-12-11'],
    ['/blog/', publishedPosts[0]?.dateModified ?? today],
    ['/blog/author/boyd/', today],
  ]);
  for (const tool of tools) routes.set(tool.href, tool.updated ?? today);
  for (const post of publishedPosts) {
    routes.set(`/blog/${post.slug}/`, post.dateModified ?? post.datePublished);
  }

  for (const [route] of routes) {
    const pagePath = publicHtmlPath(outputDirectory, route);
    const page = await readFile(pagePath, 'utf8');
    await writeFile(pagePath, enhancePage(page, route, origin, config));
  }

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[
    ...routes.entries(),
  ]
    .map(
      ([route, lastmod]) =>
        `  <url><loc>${xmlEscape(`${origin}${route}`)}</loc><lastmod>${xmlEscape(lastmod)}</lastmod></url>`,
    )
    .join('\n')}\n</urlset>\n`;
  const robots = `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`;
  const latestDate = publishedPosts[0]?.datePublished ?? today;
  const items = publishedPosts
    .map(post => {
      const url = `${origin}/blog/${post.slug}/`;
      return `    <item>\n      <title>${xmlEscape(post.title)}</title>\n      <link>${xmlEscape(url)}</link>\n      <guid isPermaLink="true">${xmlEscape(url)}</guid>\n      <pubDate>${formatRssDate(post.datePublished)}</pubDate>\n      <dc:creator>${xmlEscape(post.author ?? 'Boyd')}</dc:creator>\n      <category>${xmlEscape(post.category)}</category>\n      <description>${xmlEscape(post.description)}</description>\n    </item>`;
    })
    .join('\n');
  const feed = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">\n  <channel>\n    <title>${xmlEscape(config.siteName)} Blog</title>\n    <link>${xmlEscape(`${origin}/blog/`)}</link>\n    <description>Notes on useful software, browser technology, AI infrastructure, and digital work.</description>\n    <language>${xmlEscape(config.language)}</language>\n    <atom:link href="${xmlEscape(`${origin}/feed.xml`)}" rel="self" type="application/rss+xml" />\n    <lastBuildDate>${formatRssDate(latestDate)}</lastBuildDate>\n${items}\n  </channel>\n</rss>\n`;

  await writeFile(path.join(outputDirectory, 'sitemap.xml'), sitemap);
  await writeFile(path.join(outputDirectory, 'robots.txt'), robots);
  await writeFile(path.join(outputDirectory, 'feed.xml'), feed);
  return { origin, pages: routes.size, posts: publishedPosts.length, files: 3 };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await generateSeoFiles();
  console.log(
    `Generated sitemap.xml, robots.txt, and feed.xml for ${result.pages} pages (${result.posts} posts) at ${result.origin}.`,
  );
}
