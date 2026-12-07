// Liana Labs chat inbox — Edge Function skeleton (not deployed yet).
// See docs/chat-supabase.md for the full contract and TODO list.
//
// TODO(server):
// - Persist messages in Postgres (service role) keyed by conversation/email.
// - Send a notification email to the business inbox on each user message.
// - Ingest email replies via inbound webhook as role = 'agent' messages.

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
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Until the mail/API secrets exist, fail honestly instead of faking delivery.
  if (!Deno.env.get('RESEND_API_KEY')) {
    return json({ error: 'not_configured' }, 503);
  }

  let email = '';
  if (req.method === 'GET') {
    email = new URL(req.url).searchParams.get('email') ?? '';
  } else if (req.method === 'POST') {
    const body = await req.json().catch(() => null);
    email = typeof body?.email === 'string' ? body.email : '';
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    if (!isValidEmail(email) || !text || text.length > 2000) {
      return json({ error: 'invalid_request' }, 400);
    }
    // TODO(server): upsert conversation, insert message (dedupe by clientId),
    // then send the notification email. Respond with { conversationId, message }.
    return json({ error: 'not_implemented' }, 501);
  } else {
    return json({ error: 'method_not_allowed' }, 405);
  }

  if (!isValidEmail(email)) {
    return json({ error: 'invalid_request' }, 400);
  }
  // TODO(server): select messages for this email/conversation, oldest first.
  // Respond with { messages: [{ id, role, text, ts }] }.
  return json({ error: 'not_implemented' }, 501);
});
