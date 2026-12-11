export const SUPABASE_URL = 'https://pdoqzwpmvpbvstesuinq.supabase.co';
export const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBkb3F6d3BtdnBidnN0ZXN1aW5xIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2ODEzMTAsImV4cCI6MjExMjI1NzMxMH0.NDyHI-QSbOJfupy43i4p1qGvg7cWLB_PsViZ_BtPzAg';

/**
 * @param {string} functionName
 * @param {{ method?: 'GET' | 'POST', query?: Record<string, string>, body?: unknown }} [options]
 */
export async function callSupabaseFunction(functionName, options = {}) {
  const { method = 'GET', query = {}, body } = options;
  const url = new URL(`/functions/v1/${encodeURIComponent(functionName)}`, `${SUPABASE_URL}/`);
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);

  const response = await fetch(url, {
    method,
    cache: 'no-store',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      typeof data?.error === 'string' ? data.error : `The request failed (${response.status}).`;
    throw new Error(message);
  }
  return data;
}
