# Public blog metrics and tool-request board

The public site uses the Supabase project already configured for `chat-inbox`. The browser sends
only a public anon key to the `public-content` Edge Function; the function uses the service-role key
to read and write data. Never put a service-role key in the static site.

## Deployment state and updates

Production project `pdoqzwpmvpbvstesuinq`, branch `main`:

- The base migration
  [`20261211000000_public_content.sql`](../supabase/migrations/20261211000000_public_content.sql)
  and the `public-content` Edge Function were applied through the Supabase Dashboard on 2026-12-11.
- Runtime checks returned an empty request list successfully, a successful blog-view RPC, and
  `401 permission denied` for anonymous direct table reads. No request or reply was submitted.
- The batch view-count endpoint requires the additional
  [`20261211010000_blog_view_counts.sql`](../supabase/migrations/20261211010000_blog_view_counts.sql)
  migration. It is **not yet applied**. Apply it before redeploying the updated function.
- Private request-board follow-up email, consent records, and scheduled retention require
  [`20261211020000_privacy_consent_and_retention.sql`](../supabase/migrations/20261211020000_privacy_consent_and_retention.sql).
  This migration and the matching function update are **not yet applied**.
- The CLI's saved access token was invalid during the initial audit. The Dashboard SQL Editor and
  function editor were used instead. Migrations are not automatically applied by CI.

For future changes, review and apply migrations in timestamp order, verify the target remains the
Production branch, then deploy `supabase/functions/public-content`. The existing GitHub workflow can
deploy function changes when `SUPABASE_ACCESS_TOKEN` is available. `supabase-client.js` contains only
the public URL and anon key; never put a service-role key in the static site. The function allows the
configured public site origin and local development ports 4173–4182 (`localhost` and `127.0.0.1`).
The PR #9 function also accepts HTTPS preview hosts with exactly eight lowercase hexadecimal
digits before `-landing.lianalabs.workers.dev`. Other Workers hosts and ports remain blocked.
The board query requires the status, tool URL and empathy relation from migration
`20261212000000`. Check the live schema before deploying this version. See
[work plan §17.2](work-plan.md) for deployment and verification steps.

## Request board

- One public board is served at `/tools/requests/`. Anyone can list requests, open a thread, and
  submit a reply. Requests and replies show their author-supplied display name and server timestamp.
- Display names, request titles/descriptions, and replies are public user-generated content. New
  requests also collect a private email for request clarification and requirements follow-up; public
  list/thread queries explicitly omit it. The email is not used for marketing and is scheduled for
  deletion one year after its request. Never post contact details, credentials, or confidential
  information in public fields.
- Submitting requires acknowledgement of the Terms of Use, consent to the stated email use, and
  consent to processing by the Supabase project in Mumbai, India. Consent timestamps and policy
  version are recorded. The cleanup migration schedules daily removal of expired contact emails,
  24-hour rate-limit events, and two-year-old pseudonymous view records.
- To honor an early email deletion or withdrawal request, verify the requester and run
  `update public.tool_requests set author_email = null, email_consent_at = null, international_transfer_consent_at = null, email_consent_version = null where id = '<request-uuid>';`.
  Delete the request row as well if the person asks to remove their public post; replies cascade.
- The Edge Function validates fields and applies database-backed limits of three new requests and
  ten replies per IP hash per hour. It stores only an HMAC of the IP in short-lived rate events
  (older events are removed after 24 hours); it does not store the raw IP. A hidden honeypot adds a
  basic bot check. There is no account or verified identity, so names are unverified and moderation
  is still needed.
- Remove an abusive request from the Supabase SQL Editor with
  `delete from public.tool_requests where id = '<request-uuid>';` (its replies cascade).
- Listing is paged server-side: `board_list` accepts `limit` (default 20, max 50), `offset`
  (default 0), and `q` (search over title, body, and author name, sanitized before it reaches
  PostgREST). Responses include `total` from an exact count so the client can render page
  numbers. Older deployments that ignore these parameters return the first 50 rows without
  `total`; the client then falls back to single-page mode over that list.
- Operator handling has no admin UI. Use the Supabase Dashboard Table Editor (or SQL Editor)
  on `public.tool_requests`: set `status` to `reviewing`, `planned`, `done`, or
  `unavailable` as work progresses, and set `tool_url` when a `done` request ships a tool.
  Replies live in `public.tool_request_replies` and cascade with their request. Private
  follow-up emails stay in `author_email` and are never returned by the public queries above.

## Blog view counts

- Each published article page sends its slug and a random browser ID from local storage. The Edge
  Function HMACs the ID before storing it. A browser counts at most once per post; clearing storage
  or using another browser/device can count again, so views are approximate, not audited analytics.
- A separate HMAC of the request IP is used only in 24-hour rate-limit events, capped at 60 new
  browser-level views per IP per hour. The raw IP and browser ID are not stored.
- The active slug allowlist lives in `supabase/functions/public-content/index.ts`; update it when
  publishing a new article.

## Client caching and response latency

- `public-cache.js` stores only public board responses and approximate view totals in versioned
  `localStorage` entries. Board lists and threads are fresh for 30 seconds; view totals are fresh for
  five minutes. Stale values can be shown while a refresh runs and expire after at most seven days.
- Creating a request or reply invalidates the affected board cache. A fresh board cache avoids a
  round-trip until the user explicitly refreshes.
- Article pages start with `- views`, show a cached count immediately when available, and request a
  fresh count when needed. A browser that was recently counted for that article skips a redundant
  write request while its count cache is fresh. The blog index retrieves all article totals in one
  read-only request.
- Supabase's documented
  [Smart CDN](https://supabase.com/docs/guides/storage/cdn/smart-cdn) is for Storage assets, not a
  general cache for PostgREST or Edge Function API responses; the docs say Smart CDN is enabled on
  Pro and above, while this project is on Free. Edge Functions run globally, but API caching is not
  assumed here. The function marks public GET responses with a short `Cache-Control` lifetime; the
  durable client cache is the primary fast path.

## Local verification

```sh
deno check supabase/functions/public-content/index.ts
npm run check
```

The regular build does not contact Supabase. The live list and view-count smoke checks require the
batch-count migration and updated function to be deployed; until then, the old deployed endpoint may
not support the new blog-index count request.
