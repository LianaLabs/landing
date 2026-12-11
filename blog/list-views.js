import { readPublicCache, writePublicCache } from '../public-cache.js';
import { callSupabaseFunction } from '../supabase-client.js';

const countElements = [...document.querySelectorAll('[data-blog-list-views]')];
const slugs = [...new Set(countElements.map(element => element.dataset.blogSlug).filter(Boolean))];
const cacheTtlMs = 5 * 60 * 1000;

function renderCount(slug, value) {
  const count = Number(value);
  if (!Number.isSafeInteger(count) || count < 0) return false;
  for (const element of countElements) {
    if (element.dataset.blogSlug !== slug) continue;
    element.textContent = `${count.toLocaleString()} views`;
    element.setAttribute('aria-label', `${count.toLocaleString()} approximate browser-level views`);
  }
  return true;
}

const needsRefresh = slugs.some(slug => {
  const cached = readPublicCache(`blog-views:${slug}`);
  return !cached || !renderCount(slug, cached.value) || !cached.fresh;
});

if (slugs.length && needsRefresh) {
  callSupabaseFunction('public-content', {
    query: { action: 'blog_views' },
  })
    .then(data => {
      if (!data?.views || typeof data.views !== 'object' || Array.isArray(data.views)) {
        throw new Error('invalid_view_counts');
      }
      for (const slug of slugs) {
        const count = Number(data.views[slug]);
        if (!Number.isSafeInteger(count) || count < 0) continue;
        writePublicCache(`blog-views:${slug}`, count, { ttlMs: cacheTtlMs });
        renderCount(slug, count);
      }
    })
    .catch(() => {
      // Keep cached counts, or the neutral "- views" placeholder on a cold visit.
    });
}
