const cachePrefix = 'liana.public-cache.v1:';
const maxStaleAgeMs = 7 * 24 * 60 * 60 * 1000;

/**
 * @param {string} key
 * @returns {{ value: unknown, fresh: boolean } | null}
 */
export function readPublicCache(key) {
  try {
    const raw = localStorage.getItem(`${cachePrefix}${key}`);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    const now = Date.now();
    if (
      !entry ||
      typeof entry !== 'object' ||
      typeof entry.expiresAt !== 'number' ||
      typeof entry.staleAt !== 'number' ||
      entry.staleAt <= now
    ) {
      localStorage.removeItem(`${cachePrefix}${key}`);
      return null;
    }
    return { value: entry.value, fresh: entry.expiresAt > now };
  } catch {
    return null;
  }
}

/**
 * @param {string} key
 * @param {unknown} value
 * @param {{ ttlMs: number, staleMs?: number }} options
 */
export function writePublicCache(key, value, { ttlMs, staleMs = maxStaleAgeMs }) {
  if (!Number.isFinite(ttlMs) || ttlMs < 0 || !Number.isFinite(staleMs) || staleMs < ttlMs) return;
  try {
    const now = Date.now();
    localStorage.setItem(
      `${cachePrefix}${key}`,
      JSON.stringify({
        value,
        expiresAt: now + ttlMs,
        staleAt: now + Math.min(staleMs, maxStaleAgeMs),
      }),
    );
  } catch {
    // The page remains usable when storage is disabled or full.
  }
}

/**
 * @param {string} key
 */
export function removePublicCache(key) {
  try {
    localStorage.removeItem(`${cachePrefix}${key}`);
  } catch {
    // The page remains usable when storage is disabled.
  }
}
