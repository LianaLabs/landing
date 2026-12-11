// Liana Labs chat inbox — Edge Function.
// Contract: see docs/chat-supabase.md
// - POST { action: 'send', email, text, clientId? } → stores the message and
//   returns { conversationId, message }.
// - GET ?email=... → { messages: [{ id, role, text, ts }] } for polling.
// Email notification is best-effort: when RESEND_API_KEY is set, the business
// inbox gets a copy of each incoming message. Replies arrive by inserting
// role='agent' rows (dashboard SQL), which the widget then polls. Inbound
// email reply ingestion is a later phase.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function isValidEmail(value: string): boolean {
  return (
    value.length <= 254 &&
    !value.includes('..') &&
    /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?\.)+[A-Z]{2,63}$/iu.test(
      value,
    )
  );
}

interface StoredMessage {
  id: string;
  role: string;
  body: string;
  created_at: string;
}

function toWidgetMessage(row: StoredMessage) {
  return { id: row.id, role: row.role, text: row.body, ts: Date.parse(row.created_at) };
}

async function notifyByEmail(email: string, text: string) {
  const apiKey = Deno.env.get('RESEND_API_KEY');
  if (!apiKey) return;
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: Deno.env.get('RESEND_FROM') ?? 'Liana Labs Chat <onboarding@resend.dev>',
        to: [Deno.env.get('CHAT_INBOX_TO') ?? 'boyd@lianalabs.org'],
        subject: `[Liana Labs chat] ${email}`,
        text: `New chat message from ${email}:\n\n${text}\n\nReply from the Supabase dashboard (insert a messages row with role 'agent'), or wait for email reply ingestion.`,
      }),
    });
    if (!response.ok) {
      const detail = (await response.text().catch(() => '')).slice(0, 300);
      console.error('chat-inbox: resend failed', response.status, detail);
    }
  } catch (error) {
    console.error('chat-inbox: email notification failed', error);
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceKey) {
    return json({ error: 'not_configured' }, 503);
  }
  const configuredSupabaseUrl = supabaseUrl;
  const configuredServiceKey = serviceKey;

  async function db(path: string, init: RequestInit = {}) {
    const response = await fetch(`${configuredSupabaseUrl}/rest/v1/${path}`, {
      ...init,
      headers: {
        apikey: configuredServiceKey,
        Authorization: `Bearer ${configuredServiceKey}`,
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
    const data = await response.json().catch(() => null);
    return { ok: response.ok, status: response.status, data };
  }

  if (req.method === 'GET') {
    const email = new URL(req.url).searchParams.get('email') ?? '';
    if (!isValidEmail(email)) {
      return json({ error: 'invalid_request' }, 400);
    }
    const conversations = await db(
      `conversations?email=eq.${encodeURIComponent(email)}&select=id&limit=1`,
    );
    const conversation = Array.isArray(conversations.data) ? conversations.data[0] : null;
    if (!conversation) {
      return json({ messages: [] });
    }
    const messages = await db(
      `messages?conversation_id=eq.${conversation.id}&order=created_at.asc&select=id,role,body,created_at`,
    );
    if (!messages.ok) {
      console.error('chat-inbox: list failed', messages.status);
      return json({ error: 'db_error' }, 500);
    }
    const rows = Array.isArray(messages.data) ? messages.data : [];
    return json({ messages: rows.map(toWidgetMessage) });
  }

  if (req.method !== 'POST') {
    return json({ error: 'method_not_allowed' }, 405);
  }

  const body = await req.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  const clientId = typeof body?.clientId === 'string' ? body.clientId.slice(0, 128) : '';
  const privacyConsentAt =
    typeof body?.privacyConsentAt === 'string' ? new Date(body.privacyConsentAt) : null;
  const internationalTransferConsentAt =
    typeof body?.internationalTransferConsentAt === 'string'
      ? new Date(body.internationalTransferConsentAt)
      : null;
  if (body?.action !== 'send' || !isValidEmail(email) || !text || text.length > 2000) {
    return json({ error: 'invalid_request' }, 400);
  }
  if (
    body?.privacyConsent !== true ||
    body?.internationalTransferConsent !== true ||
    body?.privacyNoticeVersion !== '2026-12-11' ||
    !privacyConsentAt ||
    Number.isNaN(privacyConsentAt.getTime()) ||
    privacyConsentAt.getTime() > Date.now() + 5 * 60 * 1000 ||
    !internationalTransferConsentAt ||
    Number.isNaN(internationalTransferConsentAt.getTime()) ||
    internationalTransferConsentAt.getTime() > Date.now() + 5 * 60 * 1000
  ) {
    return json({ error: 'consent_required' }, 400);
  }

  const upsert = await db('conversations?on_conflict=email&select=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify({
      email,
      privacy_consent_at: privacyConsentAt.toISOString(),
      international_transfer_consent_at: internationalTransferConsentAt.toISOString(),
      privacy_notice_version: body.privacyNoticeVersion,
    }),
  });
  const conversation = Array.isArray(upsert.data) ? upsert.data[0] : null;
  if (!upsert.ok || !conversation) {
    console.error('chat-inbox: conversation upsert failed', upsert.status);
    return json({ error: 'db_error' }, 500);
  }
  const conversationId = conversation.id as string;

  if (clientId) {
    const existing = await db(
      `messages?client_id=eq.${encodeURIComponent(clientId)}&select=id,role,body,created_at&limit=1`,
    );
    const found = Array.isArray(existing.data) ? existing.data[0] : null;
    if (found) {
      return json({ conversationId, message: toWidgetMessage(found), deduped: true });
    }
  }

  const inserted = await db('messages?select=id,role,body,created_at', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({
      conversation_id: conversationId,
      role: 'user',
      body: text,
      client_id: clientId || null,
    }),
  });
  const row = Array.isArray(inserted.data) ? inserted.data[0] : null;
  if (!inserted.ok || !row) {
    console.error('chat-inbox: insert failed', inserted.status);
    return json({ error: 'db_error' }, 500);
  }

  await notifyByEmail(email, text);
  return json({ conversationId, message: toWidgetMessage(row) });
});
