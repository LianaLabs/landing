// Liana Labs guided consultation + contact inbox — Edge Function.
// Contract: see docs/chat-supabase.md
//
// - session_start: visitor gives an email (reply contact only, NOT a
//   credential). The server issues a high-entropy access key; only its
//   SHA-256 hash is stored. Email alone can never read a consultation.
// - flow_save: authenticated by the access key header; stores step/answer
//   events idempotently; refreshes the 7-day expiry of open sessions.
// - otp_request / otp_verify: Resend 6-digit code (5 min, one-time,
//   attempt/resend limited). Verify rotates the session key, links the
//   email as verified, and merges only OTP-verified sessions of that
//   email into the current session (atomic RPC). Requests always answer
//   the same shape so account existence is not leaked.
// - submit_consultation: operator-only email with the full transcript;
//   idempotent by clientSubmissionId; session becomes submitted (1 year).
// - contact_submit: /contact/ web form; operator-only email; idempotent.
// Legacy email-based send/poll actions are removed on purpose.

const allowedOrigins = new Set([
  'https://lianalabs.org',
  'http://localhost:4173',
  'http://localhost:4174',
  'http://127.0.0.1:4173',
  'http://127.0.0.1:4174',
]);
const localOriginPattern = /^http:\/\/(?:localhost|127\.0\.0\.1):(?:417[3-9]|418[0-2])$/u;
const POLICY_VERSION = '2026-12-12';
const encoder = new TextEncoder();

function isAllowedOrigin(origin: string) {
  return allowedOrigins.has(origin) || localOriginPattern.test(origin);
}

function corsHeaders(req: Request) {
  const origin = req.headers.get('origin');
  return {
    'Access-Control-Allow-Origin': origin && isAllowedOrigin(origin) ? origin : 'null',
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type, x-session-key',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };
}

function json(req: Request, body: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json; charset=utf-8', ...extra },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validEmail(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const email = value.trim();
  if (email.length > 254 || email.includes('..')) return false;
  return /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?\.)+[A-Z]{2,63}$/iu.test(
    email,
  );
}

function validText(value: unknown, min: number, max: number): value is string {
  return typeof value === 'string' && value.trim().length >= min && value.trim().length <= max;
}

function clientIp(req: Request) {
  const cloudflareIp = req.headers.get('cf-connecting-ip')?.trim();
  if (cloudflareIp) return cloudflareIp;
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  const forwarded = req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
  return forwarded || 'unknown';
}

async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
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

function newAccessKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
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

function consentTimesValid(body: Record<string, unknown>) {
  const privacy =
    typeof body.privacyConsentAt === 'string' ? new Date(body.privacyConsentAt) : null;
  const transfer =
    typeof body.internationalTransferConsentAt === 'string'
      ? new Date(body.internationalTransferConsentAt)
      : null;
  const ok = (d: Date | null) =>
    d !== null && !Number.isNaN(d.getTime()) && d.getTime() <= Date.now() + 5 * 60 * 1000;
  return (
    body.privacyConsent === true &&
    body.internationalTransferConsent === true &&
    body.privacyNoticeVersion === POLICY_VERSION &&
    ok(privacy) &&
    ok(transfer)
  );
}

interface SessionRow {
  id: string;
  email: string | null;
  locale: string | null;
  keyHash: string;
  expires_at: string;
}

Deno.serve(async req => {
  const origin = req.headers.get('origin');
  if (origin && !isAllowedOrigin(origin)) return json(req, { error: 'origin_not_allowed' }, 403);
  if (req.method === 'OPTIONS')
    return new Response(null, { status: 204, headers: corsHeaders(req) });
  if (req.method !== 'POST') {
    return json(req, { error: 'method_not_allowed' }, 405, { Allow: 'POST, OPTIONS' });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !serviceKey) return json(req, { error: 'not_configured' }, 503);

  async function db(path: string, init: RequestInit = {}) {
    const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
      ...init,
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
    const data = await response.json().catch(() => null);
    return { ok: response.ok, status: response.status, data };
  }

  async function sendOperatorMail(submissionId: string, subject: string, text: string) {
    const apiKey = Deno.env.get('RESEND_API_KEY');
    if (!apiKey) return false;
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `inbox/${submissionId}`,
        },
        body: JSON.stringify({
          from: Deno.env.get('RESEND_FROM') ?? 'Liana Labs <onboarding@resend.dev>',
          to: [Deno.env.get('CHAT_INBOX_TO') ?? 'boyd@lianalabs.org'],
          subject,
          text,
        }),
      });
      if (!response.ok) {
        console.error('chat-inbox: resend failed', response.status);
        return false;
      }
      return true;
    } catch {
      console.error('chat-inbox: resend request failed');
      return false;
    }
  }

  async function sendOtpMail(email: string, code: string) {
    const apiKey = Deno.env.get('RESEND_API_KEY');
    if (!apiKey) return false;
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: Deno.env.get('RESEND_FROM') ?? 'Liana Labs <onboarding@resend.dev>',
          to: [email],
          subject: '[Liana Labs] Your verification code',
          text: `Your Liana Labs verification code is ${code}. It expires in 5 minutes. If you did not request it, ignore this email.`,
        }),
      });
      if (!response.ok) console.error('chat-inbox: otp resend failed', response.status);
      return response.ok;
    } catch {
      console.error('chat-inbox: otp resend request failed');
      return false;
    }
  }

  async function reserveAction(action: 'session' | 'otp' | 'contact') {
    const result = await db('rpc/reserve_consultation_action', {
      method: 'POST',
      body: JSON.stringify({
        p_actor_hash: await hmac(serviceKey, `ip:${clientIp(req)}`),
        p_action: action,
      }),
    });
    return result.ok && result.data === true;
  }

  async function sessionFromKey(): Promise<SessionRow | null> {
    const key = req.headers.get('x-session-key') ?? '';
    if (!key || key.length > 128) return null;
    const hash = await sha256Hex(key);
    const result = await db(
      `consultation_sessions?access_key_hash=eq.${hash}&select=id,email,locale,expires_at&limit=1`,
    );
    const row = Array.isArray(result.data) ? result.data[0] : null;
    if (!isRecord(row) || typeof row.id !== 'string') return null;
    if (typeof row.expires_at !== 'string' || !(Date.parse(row.expires_at) > Date.now()))
      return null;
    return {
      id: row.id,
      email: typeof row.email === 'string' ? row.email : null,
      locale: typeof row.locale === 'string' ? row.locale : null,
      keyHash: hash,
      expires_at: row.expires_at,
    };
  }

  const maxBodyBytes = 32_768;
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

  // --- session_start -------------------------------------------------------
  if (payload.action === 'session_start') {
    if (!validEmail(payload.email) || !consentTimesValid(payload)) {
      return json(req, { error: 'invalid_request' }, 400);
    }
    if (!(await reserveAction('session'))) {
      return json(req, { error: 'rate_limited' }, 429, { 'Retry-After': '3600' });
    }
    const accessKey = newAccessKey();
    const inserted = await db('consultation_sessions?select=id,expires_at', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        access_key_hash: await sha256Hex(accessKey),
        email: payload.email.trim().toLowerCase(),
        locale: payload.locale === 'ko' ? 'ko' : 'en',
      }),
    });
    const row = Array.isArray(inserted.data) ? inserted.data[0] : null;
    if (!inserted.ok || !isRecord(row) || typeof row.id !== 'string') {
      console.error('chat-inbox: session_start failed', inserted.status);
      return json(req, { error: 'service_unavailable' }, 503);
    }
    return json(req, { sessionId: row.id, accessKey, expiresAt: row.expires_at }, 201);
  }

  // --- flow_save -----------------------------------------------------------
  if (payload.action === 'flow_save') {
    const session = await sessionFromKey();
    if (!session) return json(req, { error: 'unauthorized' }, 401);
    const events = Array.isArray(payload.events) ? payload.events : [];
    const rows = events
      .filter(isRecord)
      .filter(
        e =>
          typeof e.clientId === 'string' &&
          e.clientId.length >= 1 &&
          e.clientId.length <= 128 &&
          typeof e.text === 'string' &&
          e.text.trim().length >= 1 &&
          e.text.length <= 4000 &&
          (e.role === 'user' || e.role === 'agent' || e.role === 'system'),
      )
      .map(e => ({
        client_id: e.clientId as string,
        role: e.role as string,
        kind: e.kind === 'step' || e.kind === 'answer' || e.kind === 'system' ? e.kind : 'note',
        body: (e.text as string).trim(),
      }));
    if (!rows.length || rows.length !== events.length)
      return json(req, { error: 'invalid_request' }, 400);
    const result = await db('rpc/save_consultation_flow', {
      method: 'POST',
      body: JSON.stringify({
        p_key_hash: session.keyHash,
        p_locale: payload.locale === 'ko' || payload.locale === 'en' ? payload.locale : null,
        p_events: rows,
      }),
    });
    if (!result.ok) return json(req, { error: 'service_unavailable' }, 503);
    if (!isRecord(result.data)) return json(req, { error: 'unauthorized' }, 401);
    return json(req, result.data);
  }

  // --- otp_request (uniform response: no existence leak) -------------------
  if (payload.action === 'otp_request') {
    if (!validEmail(payload.email)) return json(req, { accepted: true }, 202);
    const email = payload.email.trim().toLowerCase();
    if (!(await reserveAction('otp'))) {
      return json(req, { accepted: true }, 202);
    }
    const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
    const inserted = await db('rpc/issue_consultation_otp', {
      method: 'POST',
      body: JSON.stringify({
        p_email: email,
        p_code_hash: await hmac(serviceKey, `otp:${email}:${code}`),
      }),
    });
    if (!inserted.ok || inserted.data !== true) return json(req, { accepted: true }, 202);
    await sendOtpMail(email, code);
    return json(req, { accepted: true }, 202);
  }

  // --- otp_verify ----------------------------------------------------------
  if (payload.action === 'otp_verify') {
    const session = await sessionFromKey();
    const email = validEmail(payload.email) ? payload.email.trim().toLowerCase() : '';
    const code = typeof payload.code === 'string' ? payload.code.trim() : '';
    if (!session || !email || session.email !== email || !/^\d{6}$/u.test(code)) {
      return json(req, { error: 'invalid_code' }, 400);
    }
    if (!(await reserveAction('otp'))) {
      return json(req, { error: 'invalid_code' }, 400);
    }
    // Attempt counting + one-time consumption happen atomically in the RPC
    // (row lock + advisory lock), so concurrent verifies cannot bypass the
    // 5-attempt limit the way separate check/patch requests could.
    const expected = await hmac(serviceKey, `otp:${email}:${code}`);
    const verified = await db('rpc/verify_consultation_otp', {
      method: 'POST',
      body: JSON.stringify({ p_email: email, p_code_hash: expected }),
    });
    if (!verified.ok) {
      console.error('chat-inbox: otp verify rpc failed', verified.status);
      return json(req, { error: 'service_unavailable' }, 503);
    }
    const verdict = isRecord(verified.data) ? verified.data : {};
    if (verdict.ok !== true) {
      return json(req, { error: 'invalid_code' }, 400);
    }

    const accessKey = newAccessKey();
    const merged = await db('rpc/merge_consultation_sessions', {
      method: 'POST',
      body: JSON.stringify({
        p_key_hash: session.keyHash,
        p_email: email,
        p_new_key_hash: await sha256Hex(accessKey),
      }),
    });
    if (!merged.ok || !isRecord(merged.data) || !Array.isArray(merged.data.messages)) {
      return json(req, { error: 'service_unavailable' }, 503);
    }
    const rows = merged.data.messages;
    return json(req, {
      sessionId: session.id,
      accessKey,
      expiresAt: merged.data.expiresAt,
      merged: merged.data.merged,
      messages: rows.map(row => {
        const r = isRecord(row) ? row : {};
        return {
          id: r.id,
          clientId: r.client_id,
          role: r.role,
          kind: r.kind,
          text: r.body,
          ts: typeof r.created_at === 'string' ? Date.parse(r.created_at) : Date.now(),
        };
      }),
    });
  }

  // --- submit_consultation --------------------------------------------------
  if (payload.action === 'submit_consultation') {
    const session = await sessionFromKey();
    const clientSubmissionId =
      typeof payload.clientSubmissionId === 'string' ? payload.clientSubmissionId : '';
    if (!session || clientSubmissionId.length < 1 || clientSubmissionId.length > 128) {
      return json(req, { error: 'invalid_request' }, 400);
    }
    const existing = await db(
      `consultation_submissions?kind=eq.consultation&session_id=eq.${session.id}&client_id=eq.${encodeURIComponent(clientSubmissionId)}&select=id,emailed_at,created_at&limit=1`,
    );
    if (!existing.ok) return json(req, { error: 'service_unavailable' }, 503);
    const found = Array.isArray(existing.data) ? existing.data[0] : null;
    if (isRecord(found) && found.emailed_at) {
      return json(req, {
        submissionId: found.id,
        emailed: true,
        deduped: true,
        expiresAt: session.expires_at,
      });
    }
    if (!(await reserveAction('contact'))) {
      return json(req, { error: 'rate_limited' }, 429, { 'Retry-After': '3600' });
    }
    let row = found;
    if (!row) {
      const inserted = await db('consultation_submissions?select=id,created_at', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          session_id: session.id,
          client_id: clientSubmissionId,
          kind: 'consultation',
          payload: isRecord(payload.summary) ? payload.summary : {},
        }),
      });
      row = inserted.ok && Array.isArray(inserted.data) ? inserted.data[0] : null;
    }
    if (!isRecord(row) || typeof row.id !== 'string' || typeof row.created_at !== 'string')
      return json(req, { error: 'service_unavailable' }, 503);
    const mailText = await buildConsultationMailText(session, payload, row.created_at);
    if (!mailText) return json(req, { error: 'service_unavailable' }, 503);
    const sent = await sendOperatorMail(
      row.id,
      `[Liana Labs consultation] ${session.id}`,
      mailText,
    );
    if (!sent) return json(req, { error: 'mail_failed' }, 502);
    const marked = await db('rpc/mark_consultation_emailed', {
      method: 'POST',
      body: JSON.stringify({ p_submission_id: row.id }),
    });
    if (!marked.ok || !isRecord(marked.data))
      return json(req, { error: 'service_unavailable' }, 503);
    return json(
      req,
      { submissionId: row.id, emailed: true, expiresAt: marked.data.expiresAt },
      found ? 200 : 201,
    );
  }

  async function buildConsultationMailText(
    sess: SessionRow,
    body: Record<string, unknown>,
    createdAt: string,
  ) {
    const messages = await db(
      `consultation_messages?session_id=eq.${sess.id}&order=created_at.asc&select=role,kind,body,created_at`,
    );
    if (!messages.ok || !Array.isArray(messages.data)) return null;
    const rows = messages.data;
    const transcript = rows
      .map(row => {
        const r = isRecord(row) ? row : {};
        const when = typeof r.created_at === 'string' ? r.created_at : '';
        return `[${when}] ${String(r.role ?? '')}/${String(r.kind ?? '')}: ${String(r.body ?? '')}`;
      })
      .join('\n');
    const summary = isRecord(body.summary) ? body.summary : {};
    const summaryLines = Object.entries(summary)
      .map(([key, value]) => `${key}: ${typeof value === 'string' ? value : JSON.stringify(value)}`)
      .join('\n');
    return [
      `Consultation submitted at ${createdAt}`,
      `Session ID: ${sess.id}`,
      `Reply email: ${sess.email ?? '(not linked)'}`,
      `Locale: ${sess.locale ?? 'en'}`,
      ``,
      `Summary:`,
      summaryLines,
      ``,
      `Full transcript:`,
      transcript || '(no saved events)',
    ].join('\n');
  }

  // --- contact_submit --------------------------------------------------------
  if (payload.action === 'contact_submit') {
    const clientSubmissionId =
      typeof payload.clientSubmissionId === 'string' ? payload.clientSubmissionId : '';
    if (
      clientSubmissionId.length < 1 ||
      clientSubmissionId.length > 128 ||
      !validText(payload.topic, 1, 80) ||
      !validText(payload.name, 1, 80) ||
      !validEmail(payload.replyEmail) ||
      !validText(payload.message, 1, 3000) ||
      (payload.schedule !== undefined &&
        payload.schedule !== null &&
        !validText(payload.schedule, 0, 100)) ||
      !consentTimesValid(payload)
    ) {
      return json(req, { error: 'invalid_request' }, 400);
    }
    if (typeof payload.website === 'string' && payload.website.trim()) {
      return json(req, { accepted: true }, 202);
    }
    const existing = await db(
      `consultation_submissions?kind=eq.contact&client_id=eq.${encodeURIComponent(clientSubmissionId)}&select=id,emailed_at&limit=1`,
    );
    if (!existing.ok) return json(req, { error: 'service_unavailable' }, 503);
    const found = Array.isArray(existing.data) ? existing.data[0] : null;
    if (isRecord(found) && found.emailed_at)
      return json(req, { submissionId: found.id, emailed: true, deduped: true });
    if (!(await reserveAction('contact'))) {
      return json(req, { error: 'rate_limited' }, 429, { 'Retry-After': '3600' });
    }
    const mailText = [
      `Contact form submission`,
      `Topic: ${payload.topic}`,
      `Name or team: ${payload.name}`,
      `Reply email: ${payload.replyEmail}`,
      payload.schedule ? `Target timing: ${payload.schedule}` : null,
      ``,
      String(payload.message),
    ]
      .filter(Boolean)
      .join('\n');
    let row = found;
    if (!row) {
      const inserted = await db('consultation_submissions?select=id', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          session_id: null,
          client_id: clientSubmissionId,
          kind: 'contact',
          payload: {
            topic: payload.topic,
            name: payload.name,
            replyEmail: payload.replyEmail,
            schedule: payload.schedule ?? null,
            message: payload.message,
            privacyNoticeVersion: POLICY_VERSION,
          },
        }),
      });
      row = inserted.ok && Array.isArray(inserted.data) ? inserted.data[0] : null;
    }
    if (!isRecord(row) || typeof row.id !== 'string')
      return json(req, { error: 'service_unavailable' }, 503);
    const sent = await sendOperatorMail(row.id, `[Liana Labs inquiry] ${payload.topic}`, mailText);
    if (!sent) return json(req, { error: 'mail_failed' }, 502);
    const marked = await db(`consultation_submissions?id=eq.${row.id}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ emailed_at: new Date().toISOString() }),
    });
    if (!marked.ok) return json(req, { error: 'service_unavailable' }, 503);
    return json(req, { submissionId: row.id, emailed: true }, found ? 200 : 201);
  }

  return json(req, { error: 'unknown_action' }, 400);
});
