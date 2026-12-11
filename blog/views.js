import { readPublicCache, writePublicCache } from '../public-cache.js';
import { callSupabaseFunction } from '../supabase-client.js';

const viewCount = document.querySelector('[data-blog-views]');
const slug = document.body.dataset.blogSlug ?? '';
const cacheKey = `blog-views:${slug}`;
const cached = slug ? readPublicCache(cacheKey) : null;
const cacheTtlMs = 5 * 60 * 1000;
const countedCacheKey = `blog-view-counted:${slug}`;

function renderCount(value) {
  const count = Number(value);
  if (!Number.isSafeInteger(count) || count < 0) throw new Error('invalid_count');
  viewCount.textContent = `${count.toLocaleString()} views`;
  viewCount.setAttribute('aria-label', `${count.toLocaleString()} approximate browser-level views`);
}

if (viewCount && slug) {
  const cachedCount = Number(cached?.value);
  if (Number.isSafeInteger(cachedCount) && cachedCount >= 0) {
    renderCount(cachedCount);
  }

  if (!(cached?.fresh && readPublicCache(countedCacheKey)?.fresh)) {
    const viewerStorageKey = 'liana.blog.viewer.v1';
    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

    function getViewerId() {
      try {
        const saved = localStorage.getItem(viewerStorageKey);
        if (saved && uuidPattern.test(saved)) return saved;
        const id = crypto.randomUUID();
        localStorage.setItem(viewerStorageKey, id);
        return id;
      } catch {
        return crypto.randomUUID();
      }
    }

    try {
      callSupabaseFunction('public-content', {
        method: 'POST',
        body: { action: 'blog_view', slug, visitorId: getViewerId() },
      })
        .then(data => {
          const count = Number(data?.views);
          if (!Number.isSafeInteger(count) || count < 0) throw new Error('invalid_count');
          writePublicCache(cacheKey, count, { ttlMs: cacheTtlMs });
          writePublicCache(countedCacheKey, true, { ttlMs: 24 * 60 * 60 * 1000 });
          renderCount(count);
        })
        .catch(() => {
          if (!Number.isSafeInteger(cachedCount) || cachedCount < 0) {
            viewCount.textContent = '- views';
            viewCount.removeAttribute('aria-label');
          }
        });
    } catch {
      if (!Number.isSafeInteger(cachedCount) || cachedCount < 0) viewCount.textContent = '- views';
    }
  }
}
