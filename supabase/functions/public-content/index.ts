// Public blog view counts and the central browser-tool request board.
// All database access uses the service role; anonymous clients never access tables directly.

const allowedOrigins = new Set([
  'https://lianalabs.org',
  'http://localhost:4173',
  'http://localhost:4174',
  'http://127.0.0.1:4173',
  'http://127.0.0.1:4174',
]);
const localOriginPattern = /^http:\/\/(?:localhost|127\.0\.0\.1):(?:417[3-9]|418[0-2])$/u;
const previewOriginPattern = /^https:\/\/[0-9a-f]{8}-landing\.lianalabs\.workers\.dev$/u;
const blogSlugs = new Set([
  'claude-tag-slack-ga',
  'young-ai-founders-always-on',
  'designers-replaced-by-colleagues',
  'vegas-buffet-paradox-taste',
  'economics-be-damned-rewrites',
  'attention-is-all-you-need',
  'new-autodidacts-lifelong-learning',
  'ai-burnout-discussion',
  'claude-mobile-cards',
  'nano-banana-3-image-experience',
  'lg-energy-solution-factory-shutdown',
  'hyundai-card-merchant-leak',
  'gemini-transcribe-models',
  'claude-explore-artifacts',
  'meta-muse-korea',
  'cloudflare-cf-cli-1-0',
  'cisco-email-gateway-rce',
  'universal-brain-model',
  'qwen-svg-pure-code',
  'jeveration-one-pass-images',
  'local-llm-development-test',
  'bento-take-apart-software',
  'cli-anything-agent-native',
  'unslop-anything-ui-review',
  'baton-coding-workspace',
  'pixel-art-games-with-ai',
  'jinggeom-bereavement-guide',
  'beam-2-pre-rl-checkpoint',
  'aa-calendarbench-consistency',
  'claude-opus-45-retirement',
  'internet-new-locks-soghoian',
  'stripe-webmcp-checkout',
  'google-sites-html-drafts',
  'claude-artifacts-install-as-apps',
  'opera-browser-connector-tabs',
  'zed-gpui-own-repository',
  'earendil-radius-ga',
  'openface-model-archive',
  'spafford-vulnerability-flood',
  'test-website-real-task',
  'cryptography-researchers-letter',
  'atlas-visualizes-code',
  'gpt-6-3-astra-cost-per-task',
  'opera-webmcp-declared-tools',
  'gemini-history-is-not-one-setting',
  'before-ai-agent-account-access',
  'gestalt-design-benchmark',
  'agents-need-a-judge',
  'ai-credits-runway',
  'december-2026-ai-model-benchmarks',
  'small-model-serving-economics',
  'grok-for-builders-program',
  'browser-native-document-tools',
  'mcp-contract-not-permission',
  'token-estimate-is-not-tokenizer',
]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const visitorIdPattern = uuidPattern;
const encoder = new TextEncoder();
const publicReadCacheHeaders = {
  'Cache-Control': 'public, max-age=30, stale-while-revalidate=120',
};

function isAllowedOrigin(origin: string) {
  return (
    allowedOrigins.has(origin) ||
    localOriginPattern.test(origin) ||
    previewOriginPattern.test(origin)
  );
}

function corsHeaders(req: Request) {
  const origin = req.headers.get('origin');
  return {
    'Access-Control-Allow-Origin': origin && isAllowedOrigin(origin) ? origin : 'null',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };
}

function json(
  req: Request,
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(req),
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
}

function clientIp(req: Request) {
  const cloudflareIp = req.headers.get('cf-connecting-ip')?.trim();
  if (cloudflareIp) return cloudflareIp;
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  const forwarded = req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
  return forwarded || 'unknown';
}

async function hmac(secret: string, value: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(value));
  return [...new Uint8Array(signature)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

function validText(value: unknown, min: number, max: number): value is string {
  return typeof value === 'string' && value.trim().length >= min && value.trim().length <= max;
}

function validEmail(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const email = value.trim();
  if (email.length > 254 || email.includes('..')) return false;
  return /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?\.)+[A-Z]{2,63}$/iu.test(
    email,
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function readLimitedBody(req: Request, maxBytes: number) {
  const reader = req.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let size = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new Error('payload_too_large');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

Deno.serve(async req => {
  const origin = req.headers.get('origin');
  if (origin && !isAllowedOrigin(origin)) {
    return json(req, { error: 'origin_not_allowed' }, 403);
  }
  if (req.method === 'OPTIONS')
    return new Response(null, { status: 204, headers: corsHeaders(req) });

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !serviceKey) return json(req, { error: 'not_configured' }, 503);

  async function db(path: string, query: Record<string, string> = {}, init: RequestInit = {}) {
    const url = new URL(`/rest/v1/${path}`, supabaseUrl);
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
    const response = await fetch(url, {
      ...init,
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
    const data = await response.json().catch(() => null);
    return { ok: response.ok, status: response.status, data, headers: response.headers };
  }

  if (req.method === 'GET') {
    const url = new URL(req.url);
    const action = url.searchParams.get('action') ?? 'board_list';
    if (action === 'board_list') {
      const rawLimit = url.searchParams.get('limit') ?? '';
      const rawOffset = url.searchParams.get('offset') ?? '';
      const limit = /^\d+$/u.test(rawLimit)
        ? Math.min(50, Math.max(1, Number.parseInt(rawLimit, 10)))
        : 20;
      const offset = /^\d+$/u.test(rawOffset)
        ? Math.min(100000, Number.parseInt(rawOffset, 10))
        : 0;
      // Search is token-sanitized so user input cannot break the PostgREST or-filter.
      const query = (url.searchParams.get('q') ?? '')
        .replace(/[%_\\,()*"']/gu, ' ')
        .trim()
        .slice(0, 100);
      const filters: Record<string, string> = {
        select:
          'id,title,body,author_name,created_at,status,tool_url,tool_request_replies(count),tool_request_empathy(count)',
        order: 'created_at.desc',
        limit: String(limit),
        offset: String(offset),
      };
      if (query) {
        filters.or = `(title.ilike.*${query}*,body.ilike.*${query}*,author_name.ilike.*${query}*)`;
      }
      const result = await db('tool_requests', filters, {
        headers: { Prefer: 'count=exact' },
      });
      if (!result.ok) {
        console.error('public-content: board list failed', result.status);
        return json(req, { error: 'service_unavailable' }, 503);
      }
      const range = result.headers.get('content-range') ?? '';
      const total = Number.parseInt(range.split('/')[1] ?? '', 10);
      return json(
        req,
        {
          requests: Array.isArray(result.data) ? result.data : [],
          total: Number.isSafeInteger(total) && total >= 0 ? total : null,
          limit,
          offset,
        },
        200,
        publicReadCacheHeaders,
      );
    }

    if (action === 'board_thread') {
      const id = url.searchParams.get('id') ?? '';
      if (!uuidPattern.test(id)) return json(req, { error: 'invalid_request' }, 400);
      const result = await db('tool_requests', {
        select:
          'id,title,body,author_name,created_at,status,tool_url,tool_request_replies(id,author_name,body,created_at),tool_request_empathy(count)',
        id: `eq.${id}`,
        'tool_request_replies.order': 'created_at.asc',
        limit: '1',
      });
      if (!result.ok) {
        console.error('public-content: board thread failed', result.status);
        return json(req, { error: 'service_unavailable' }, 503);
      }
      const request = Array.isArray(result.data) ? result.data[0] : null;
      if (!request) return json(req, { error: 'not_found' }, 404);
      return json(req, { request }, 200, publicReadCacheHeaders);
    }

    if (action === 'blog_views') {
      const result = await db(
        'rpc/get_blog_post_view_counts',
        {},
        {
          method: 'POST',
          body: JSON.stringify({ p_slugs: [...blogSlugs] }),
        },
      );
      if (!result.ok) {
        console.error('public-content: blog view list failed', result.status);
        return json(req, { error: 'service_unavailable' }, 503);
      }
      const views = Object.fromEntries([...blogSlugs].map(slug => [slug, 0]));
      if (Array.isArray(result.data)) {
        for (const row of result.data) {
          if (!isRecord(row) || typeof row.slug !== 'string' || !blogSlugs.has(row.slug)) continue;
          const count = Number(row.views);
          if (Number.isSafeInteger(count) && count >= 0) views[row.slug] = count;
        }
      }
      return json(req, { views }, 200, publicReadCacheHeaders);
    }
    return json(req, { error: 'unknown_action' }, 400);
  }

  if (req.method !== 'POST') {
    return json(req, { error: 'method_not_allowed' }, 405, { Allow: 'GET, POST, OPTIONS' });
  }
  const maxBodyBytes = 16_384;
  const length = Number(req.headers.get('content-length') ?? 0);
  if (Number.isFinite(length) && length > maxBodyBytes) {
    return json(req, { error: 'payload_too_large' }, 413);
  }
  if (!req.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    return json(req, { error: 'json_required' }, 415);
  }

  let payload: unknown;
  try {
    payload = JSON.parse(await readLimitedBody(req, maxBodyBytes));
  } catch (error) {
    if (error instanceof Error && error.message === 'payload_too_large') {
      return json(req, { error: 'payload_too_large' }, 413);
    }
    return json(req, { error: 'invalid_request' }, 400);
  }
  if (!isRecord(payload) || typeof payload.action !== 'string') {
    return json(req, { error: 'invalid_request' }, 400);
  }

  if (payload.action === 'blog_view') {
    const slug = typeof payload.slug === 'string' ? payload.slug : '';
    const visitorId = typeof payload.visitorId === 'string' ? payload.visitorId : '';
    if (!blogSlugs.has(slug) || !visitorIdPattern.test(visitorId)) {
      return json(req, { error: 'invalid_request' }, 400);
    }
    const ipHash = await hmac(serviceKey, `ip:${clientIp(req)}`);
    const viewerHash = await hmac(serviceKey, `viewer:${visitorId}`);
    const result = await db(
      'rpc/record_blog_post_view',
      {},
      {
        method: 'POST',
        body: JSON.stringify({
          p_slug: slug,
          p_viewer_hash: viewerHash,
          p_actor_hash: ipHash,
        }),
      },
    );
    if (!result.ok) {
      console.error('public-content: blog view failed', result.status);
      return json(req, { error: 'service_unavailable' }, 503);
    }
    const data = isRecord(result.data) ? result.data : {};
    return json(req, {
      views: Number(data.views) || 0,
      counted: data.counted === true,
    });
  }

  const ipHash = await hmac(serviceKey, `ip:${clientIp(req)}`);
  if (payload.action === 'create_request') {
    if (
      !validText(payload.authorName, 1, 60) ||
      !validText(payload.title, 3, 120) ||
      !validText(payload.body, 10, 3000)
    ) {
      return json(req, { error: 'invalid_request' }, 400);
    }
    if (!validEmail(payload.authorEmail)) {
      return json(req, { error: 'invalid_email' }, 400);
    }
    if (
      payload.termsAccepted !== true ||
      payload.publicPostConsent !== true ||
      payload.emailConsent !== true ||
      payload.internationalTransferConsent !== true
    ) {
      return json(req, { error: 'consent_required' }, 400);
    }
    if (typeof payload.website === 'string' && payload.website.trim()) {
      return json(req, { accepted: true }, 202);
    }
    const result = await db(
      'rpc/create_tool_request',
      {},
      {
        method: 'POST',
        body: JSON.stringify({
          p_actor_hash: ipHash,
          p_author_name: payload.authorName.trim(),
          p_author_email: payload.authorEmail.trim().toLowerCase(),
          p_title: payload.title.trim(),
          p_body: payload.body.trim(),
          p_terms_accepted: payload.termsAccepted,
          p_public_post_consent: payload.publicPostConsent,
          p_email_consent: payload.emailConsent,
          p_international_transfer_consent: payload.internationalTransferConsent,
          p_policy_version: '2026-12-12',
        }),
      },
    );
    if (!result.ok) {
      if (JSON.stringify(result.data).includes('rate_limited')) {
        return json(req, { error: 'rate_limited' }, 429, { 'Retry-After': '3600' });
      }
      console.error('public-content: request creation failed', result.status);
      return json(req, { error: 'service_unavailable' }, 503);
    }
    const createdRequest = isRecord(result.data) ? result.data : {};
    return json(
      req,
      {
        request: {
          id: createdRequest.id,
          title: createdRequest.title,
          body: createdRequest.body,
          author_name: createdRequest.author_name,
          created_at: createdRequest.created_at,
        },
      },
      201,
    );
  }

  if (payload.action === 'create_reply') {
    const requestId = typeof payload.requestId === 'string' ? payload.requestId : '';
    if (
      !uuidPattern.test(requestId) ||
      !validText(payload.authorName, 1, 60) ||
      !validText(payload.body, 1, 2000)
    ) {
      return json(req, { error: 'invalid_request' }, 400);
    }
    if (typeof payload.website === 'string' && payload.website.trim()) {
      return json(req, { accepted: true }, 202);
    }
    const result = await db(
      'rpc/create_tool_request_reply',
      {},
      {
        method: 'POST',
        body: JSON.stringify({
          p_actor_hash: ipHash,
          p_request_id: requestId,
          p_author_name: payload.authorName.trim(),
          p_body: payload.body.trim(),
        }),
      },
    );
    if (!result.ok) {
      if (JSON.stringify(result.data).includes('rate_limited')) {
        return json(req, { error: 'rate_limited' }, 429, { 'Retry-After': '3600' });
      }
      if (result.status === 404 || JSON.stringify(result.data).includes('foreign key')) {
        return json(req, { error: 'not_found' }, 404);
      }
      console.error('public-content: reply creation failed', result.status);
      return json(req, { error: 'service_unavailable' }, 503);
    }
    return json(req, { reply: result.data }, 201);
  }

  // Visitor-UUID empathy: the browser sends only a random UUID; the server
  // stores HMAC hashes of it and never the raw UUID or the client IP.
  if (payload.action === 'empathize') {
    const requestId = typeof payload.requestId === 'string' ? payload.requestId : '';
    const visitorId = typeof payload.visitorId === 'string' ? payload.visitorId : '';
    if (!uuidPattern.test(requestId) || !visitorIdPattern.test(visitorId)) {
      return json(req, { error: 'invalid_request' }, 400);
    }
    const visitorHash = await hmac(serviceKey, `empathy:${visitorId}`);
    // Abuse limit is keyed by a short-lived HMAC of the client IP (same
    // transient actor pattern as OTP/contact; rate-limit events are purged
    // after 24h and the raw IP is never stored). Keying the limit by the
    // visitor UUID alone would let a regenerated UUID reset the bucket.
    // The empathy subject itself stays visitor-hash based (one per visitor
    // per request, atomic in the RPC); VPN rotation can still evade the
    // IP bucket, which is accepted under the no-raw-IP constraint.
    const result = await db(
      'rpc/record_tool_request_empathy',
      {},
      {
        method: 'POST',
        body: JSON.stringify({
          p_request_id: requestId,
          p_visitor_hash: visitorHash,
          p_actor_hash: ipHash,
        }),
      },
    );
    if (!result.ok) {
      const detail = JSON.stringify(result.data ?? '');
      if (detail.includes('rate_limited')) {
        return json(req, { error: 'rate_limited' }, 429, { 'Retry-After': '3600' });
      }
      if (detail.includes('not_found') || result.status === 404) {
        return json(req, { error: 'not_found' }, 404);
      }
      console.error('public-content: empathy failed', result.status);
      return json(req, { error: 'service_unavailable' }, 503);
    }
    const data = isRecord(result.data) ? result.data : {};
    return json(req, {
      count: Number(data.count) || 0,
      reacted: data.reacted === true,
    });
  }

  return json(req, { error: 'unknown_action' }, 400);
});
