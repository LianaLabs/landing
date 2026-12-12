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
  status: string;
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

  async function sendOperatorMail(subject: string, text: string) {
    const apiKey = Deno.env.get('RESEND_API_KEY');
    if (!apiKey) return false;
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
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

  async function rateLimited(actorHash: string, action: string, limit: number) {
    await db(
      `public_action_events?created_at=lt.${encodeURIComponent(new Date(Date.now() - 24 * 3600_000).toISOString())}`,
      { method: 'DELETE', headers: { Prefer: 'return=minimal' } },
    ).catch(() => null);
    const recent = await db(
      `public_action_events?actor_hash=eq.${actorHash}&action=eq.${action}&created_at=gte.${encodeURIComponent(new Date(Date.now() - 3600_000).toISOString())}&select=id`,
    );
    const count = Array.isArray(recent.data) ? recent.data.length : 0;
    return count >= limit;
  }

  async function recordEvent(actorHash: string, action: string) {
    await db('public_action_events', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ actor_hash: actorHash, action }),
    });
  }

  async function sessionFromKey(): Promise<SessionRow | null> {
    const key = req.headers.get('x-session-key') ?? '';
    if (!key || key.length > 128) return null;
    const hash = await sha256Hex(key);
    const result = await db(
      `consultation_sessions?access_key_hash=eq.${hash}&select=id,email,locale,status,expires_at&limit=1`,
    );
    const row = Array.isArray(result.data) ? result.data[0] : null;
    if (!isRecord(row) || typeof row.id !== 'string') return null;
    if (typeof row.expires_at === 'string' && Date.parse(row.expires_at) < Date.now()) return null;
    return {
      id: row.id,
      email: typeof row.email === 'string' ? row.email : null,
      locale: typeof row.locale === 'string' ? row.locale : null,
      status: typeof row.status === 'string' ? row.status : 'open',
      expires_at: typeof row.expires_at === 'string' ? row.expires_at : '',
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
    const actorHash = await hmac(serviceKey, `ip:${clientIp(req)}`);
    if (await rateLimited(actorHash, 'session', 20)) {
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
    await recordEvent(actorHash, 'session');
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
        session_id: session.id,
        client_id: e.clientId as string,
        role: e.role as string,
        kind: e.kind === 'step' || e.kind === 'answer' || e.kind === 'system' ? e.kind : 'note',
        body: (e.text as string).trim(),
      }));
    if (rows.length === 0) return json(req, { error: 'invalid_request' }, 400);
    const inserted = await db('consultation_messages?select=id', {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
      body: JSON.stringify(rows),
    });
    if (!inserted.ok) {
      console.error('chat-inbox: flow_save failed', inserted.status);
      return json(req, { error: 'service_unavailable' }, 503);
    }
    const nextExpiry =
      session.status === 'submitted'
        ? session.expires_at
        : new Date(Date.now() + 7 * 24 * 3600_000).toISOString();
    await db(`consultation_sessions?id=eq.${session.id}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        last_activity_at: new Date().toISOString(),
        expires_at: nextExpiry,
        locale:
          payload.locale === 'ko' || payload.locale === 'en' ? payload.locale : session.locale,
      }),
    });
    return json(req, { saved: Array.isArray(inserted.data) ? inserted.data.length : 0 });
  }

  // --- otp_request (uniform response: no existence leak) -------------------
  if (payload.action === 'otp_request') {
    if (!validEmail(payload.email)) return json(req, { accepted: true }, 202);
    const email = payload.email.trim().toLowerCase();
    const actorHash = await hmac(serviceKey, `ip:${clientIp(req)}`);
    if (await rateLimited(actorHash, 'otp', 10)) {
      return json(req, { accepted: true }, 202);
    }
    const recent = await db(
      `consultation_otps?email=eq.${encodeURIComponent(email)}&created_at=gte.${encodeURIComponent(new Date(Date.now() - 3600_000).toISOString())}&select=id`,
    );
    const recentCount = Array.isArray(recent.data) ? recent.data.length : 0;
    if (recentCount >= 3) return json(req, { accepted: true }, 202);

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const codeHash = await hmac(serviceKey, `otp:${email}:${code}`);
    await db(`consultation_otps?email=eq.${encodeURIComponent(email)}&consumed_at=is.null`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ consumed_at: new Date().toISOString() }),
    });
    const inserted = await db('consultation_otps?select=id', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        email,
        code_hash: codeHash,
        expires_at: new Date(Date.now() + 5 * 60_000).toISOString(),
      }),
    });
    if (!inserted.ok) {
      console.error('chat-inbox: otp store failed', inserted.status);
      return json(req, { accepted: true }, 202);
    }
    await recordEvent(actorHash, 'otp');
    await sendOtpMail(email, code);
    return json(req, { accepted: true }, 202);
  }

  // --- otp_verify ----------------------------------------------------------
  if (payload.action === 'otp_verify') {
    const session = await sessionFromKey();
    const email = validEmail(payload.email) ? payload.email.trim().toLowerCase() : '';
    const code = typeof payload.code === 'string' ? payload.code.trim() : '';
    if (!session || !email || !/^\d{6}$/u.test(code)) {
      return json(req, { error: 'invalid_code' }, 400);
    }
    const otps = await db(
      `consultation_otps?email=eq.${encodeURIComponent(email)}&consumed_at=is.null&order=created_at.desc&select=id,code_hash,attempts,expires_at&limit=1`,
    );
    const otp = Array.isArray(otps.data) ? otps.data[0] : null;
    if (!isRecord(otp) || typeof otp.id !== 'string') {
      return json(req, { error: 'invalid_code' }, 400);
    }
    const now = Date.now();
    const expired = typeof otp.expires_at !== 'string' || Date.parse(otp.expires_at) < now;
    const attempts = typeof otp.attempts === 'number' ? otp.attempts : 0;
    const expected = await hmac(serviceKey, `otp:${email}:${code}`);
    if (expired || attempts >= 5 || otp.code_hash !== expected) {
      await db(`consultation_otps?id=eq.${otp.id}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ attempts: attempts + 1 }),
      });
      return json(req, { error: 'invalid_code' }, 400);
    }
    await db(`consultation_otps?id=eq.${otp.id}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ consumed_at: new Date().toISOString() }),
    });

    const merged = await db('rpc/merge_consultation_sessions', {
      method: 'POST',
      body: JSON.stringify({ p_current_session: session.id, p_email: email }),
    });
    if (!merged.ok) {
      console.error('chat-inbox: merge failed', merged.status);
      return json(req, { error: 'service_unavailable' }, 503);
    }
    const accessKey = newAccessKey();
    const linked = await db(`consultation_sessions?id=eq.${session.id}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        access_key_hash: await sha256Hex(accessKey),
        email,
        email_verified_at: new Date().toISOString(),
        expires_at:
          session.status === 'submitted'
            ? session.expires_at
            : new Date(Date.now() + 7 * 24 * 3600_000).toISOString(),
      }),
    });
    const linkedRow = Array.isArray(linked.data) ? linked.data[0] : null;
    if (!linked.ok || !isRecord(linkedRow)) {
      console.error('chat-inbox: otp link failed', linked.status);
      return json(req, { error: 'service_unavailable' }, 503);
    }
    const messages = await db(
      `consultation_messages?session_id=eq.${session.id}&order=created_at.asc&select=id,client_id,role,kind,body,created_at`,
    );
    const rows = Array.isArray(messages.data) ? messages.data : [];
    return json(req, {
      sessionId: session.id,
      accessKey,
      expiresAt: linkedRow.expires_at,
      merged: typeof merged.data === 'number' ? merged.data : 0,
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
      `consultation_submissions?client_id=eq.${encodeURIComponent(clientSubmissionId)}&select=id,emailed_at&limit=1`,
    );
    const found = Array.isArray(existing.data) ? existing.data[0] : null;
    if (isRecord(found) && typeof found.id === 'string') {
      if (found.emailed_at)
        return json(req, { submissionId: found.id, emailed: true, deduped: true });
      const retryText = await buildConsultationMailText(session, payload);
      const sentAgain = await sendOperatorMail(
        `[Liana Labs consultation] ${session.id}`,
        retryText,
      );
      if (!sentAgain) return json(req, { error: 'mail_failed' }, 502);
      await markEmailed(found.id, session);
      return json(req, { submissionId: found.id, emailed: true });
    }

    const inserted = await db('consultation_submissions?select=id', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        session_id: session.id,
        client_id: clientSubmissionId,
        kind: 'consultation',
        payload: isRecord(payload.summary) ? payload.summary : {},
      }),
    });
    const row = Array.isArray(inserted.data) ? inserted.data[0] : null;
    if (!inserted.ok || !isRecord(row) || typeof row.id !== 'string') {
      console.error('chat-inbox: submission store failed', inserted.status);
      return json(req, { error: 'service_unavailable' }, 503);
    }
    const mailText = await buildConsultationMailText(session, payload);
    const sent = await sendOperatorMail(`[Liana Labs consultation] ${session.id}`, mailText);
    if (!sent) return json(req, { error: 'mail_failed' }, 502);
    await markEmailed(row.id, session);
    return json(req, { submissionId: row.id, emailed: true }, 201);
  }

  async function buildConsultationMailText(sess: SessionRow, body: Record<string, unknown>) {
    const messages = await db(
      `consultation_messages?session_id=eq.${sess.id}&order=created_at.asc&select=role,kind,body,created_at`,
    );
    const rows = Array.isArray(messages.data) ? messages.data : [];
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
      `Consultation submission`,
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

  async function markEmailed(submissionId: string, sess: SessionRow) {
    await db(`consultation_submissions?id=eq.${submissionId}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ emailed_at: new Date().toISOString() }),
    });
    const submittedAt = new Date().toISOString();
    await db(`consultation_sessions?id=eq.${sess.id}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        status: 'submitted',
        submitted_at: sess.status === 'submitted' ? undefined : submittedAt,
        expires_at: new Date(Date.now() + 365 * 24 * 3600_000).toISOString(),
      }),
    });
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
    const actorHash = await hmac(serviceKey, `ip:${clientIp(req)}`);
    if (await rateLimited(actorHash, 'contact', 5)) {
      return json(req, { error: 'rate_limited' }, 429, { 'Retry-After': '3600' });
    }
    const existing = await db(
      `consultation_submissions?client_id=eq.${encodeURIComponent(clientSubmissionId)}&select=id,emailed_at&limit=1`,
    );
    const found = Array.isArray(existing.data) ? existing.data[0] : null;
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
    if (isRecord(found) && typeof found.id === 'string') {
      if (found.emailed_at)
        return json(req, { submissionId: found.id, emailed: true, deduped: true });
      const resent = await sendOperatorMail(`[Liana Labs inquiry] ${payload.topic}`, mailText);
      if (!resent) return json(req, { error: 'mail_failed' }, 502);
      await db(`consultation_submissions?id=eq.${found.id}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ emailed_at: new Date().toISOString() }),
      });
      return json(req, { submissionId: found.id, emailed: true });
    }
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
    const row = Array.isArray(inserted.data) ? inserted.data[0] : null;
    if (!inserted.ok || !isRecord(row) || typeof row.id !== 'string') {
      console.error('chat-inbox: contact store failed', inserted.status);
      return json(req, { error: 'service_unavailable' }, 503);
    }
    await recordEvent(actorHash, 'contact');
    const sent = await sendOperatorMail(`[Liana Labs inquiry] ${payload.topic}`, mailText);
    if (!sent) return json(req, { error: 'mail_failed' }, 502);
    await db(`consultation_submissions?id=eq.${row.id}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ emailed_at: new Date().toISOString() }),
    });
    return json(req, { submissionId: row.id, emailed: true }, 201);
  }

  return json(req, { error: 'unknown_action' }, 400);
});
