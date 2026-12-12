# Liana Labs blog-writing skill

Use this skill when finding topics, researching, drafting, editing, illustrating, or publishing a
Liana Labs blog post, in any environment or session. Following this skill end to end must be enough
to reproduce the site's current blog workflow and quality bar without tribal knowledge. The site is
static, English-language, source-led, and manually reviewed.

## 1. File map

| Path                                                   | Role                                                                                                                                                                                                       |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `blog/posts.json`                                      | Published metadata source of truth (order = newest first). Drives RSS, sitemap, SEO, article rendering, and the view-count allowlist check.                                                                |
| `blog/articles/<slug>.md`                              | Published English articles (Markdown + frontmatter). Rendered to pages at build; must match `posts.json`.                                                                                                  |
| `blog/drafts/<slug>.md`                                | Unpublished drafts. Excluded from `dist/` by the build. Default landing place for all new writing.                                                                                                         |
| `blog/images/<slug>.<ext>`                             | Feature images, 1600×900, stored locally. No hotlinking.                                                                                                                                                   |
| `blog/index.html` + `blog/list-filter.js` + `blog.css` | Blog list page: cards, category chips, search, pagination.                                                                                                                                                 |
| `blog/editorial-state.json`                            | `lastGeneratedAt` + `lastBatchSlugs` for `npm run blog:plan`. Update only as described in §7.                                                                                                              |
| `scripts/render-blog-posts.mjs`                        | Renders `blog/articles/*.md` into pages. Throws if a file is not `status: published`, has no `posts.json` entry, or title/slug/category/description disagree.                                              |
| `scripts/build.mjs`, `scripts/generate-seo.mjs`        | Build copies `blog/` to `dist/` (minus `drafts/` and `articles/`), renders articles, then generates SEO metadata, `dist/feed.xml` (RSS), `dist/sitemap.xml`, `dist/robots.txt`.                            |
| `scripts/verify-tools.mjs`                             | Asserts, among other things: every post has image + alt in `dist/`, image and alt appear verbatim on the index card and article page, and the public-content allowlist equals the post slug list in order. |
| `supabase/functions/public-content/index.ts`           | `blogSlugs` allowlist for view counts. Code only until separately deployed; see §6 step 6.                                                                                                                 |
| `docs/blog-topic-research-<date>.md`                   | Research notes per batch (signals, primary sources, caveats).                                                                                                                                              |
| `docs/work-plan.md`                                    | Progress record. Append a numbered section per request/batch.                                                                                                                                              |

## 2. Topic research

1. Run `npm run blog:plan` before planning a batch and record its output (`today`, `dueCount`,
   `daysSinceGeneration`, `suggestedDates`). `dueCount` is a cadence recommendation, not a quota or
   permission. If it is zero, do not fabricate a batch record to make the planner due; a user may
   explicitly request an extra batch anyway (precedent: Dec 11 and Dec 12 duplicate batches) — in
   that case proceed, but keep editorial state honest per §7.
2. Gather leads from public signals: GeekNews (`https://news.hada.io/`, then `?page=2`, `?page=3`),
   X, Threads, Instagram, and relevant communities/news. Read X/Instagram/Threads only; never post,
   react, follow, message, or use private content. Web search may be unavailable in some
   environments — fetch pages directly from signal links instead of giving up.
3. Keep a research note at `docs/blog-topic-research-<YYYY-MM-DD>.md` containing, per candidate:
   the angle, why it helps a reader (preferably outside software teams too), the signal (platform,
   direct URL, post date, what it actually says), the primary source checked, and caveats/limits.
   If a stable social URL is unavailable, say so in the note and never cite that signal in print.
4. Treat social posts, votes, and comments as leads only — never evidence of adoption, truth, or
   causation, and never a statistic or consensus claim.
5. Verify every product behavior, date, price, rollout, eligibility, and technical claim against a
   primary source: official docs, release notes/changelog, vendor announcement, standards, source
   code/README, or a clearly identified original study. Open the source itself; a GeekNews Korean
   summary is a lead, not evidence. Note the date checked. Use independent sources for context
   (e.g. Artificial Analysis for model claims) and disclose vendor sponsorship/study limits.
6. Prefer a mix: company/product-specific issues are welcome (a named company's launch, pricing,
   policy, or controversy), plus evergreen practical topics (privacy settings, testing a website,
   learning tools, household/community organization). Explain specialized terms at first use.
7. Drop topics whose primary source cannot be opened or verified (paywall/403, summary-only
   coverage). Name the dropped topic and why in the research note instead of writing from the
   summary. Reserve list: keep checked-but-unused candidates in the note for the next batch.

## 3. Drafting

Drafts live in `blog/drafts/<slug>.md` until an explicit publish decision (§6). Never add draft
metadata to `posts.json`.

Frontmatter (exact keys; renderer parses `key: value` lines and strips one pair of surrounding
quotes). `title`, `slug`, `category`, and `description` must later match `posts.json` byte-for-byte:

```md
---
status: draft
title: 'Example title: what the reader can decide'
slug: 'example-slug'
category: 'AI tools'
description: 'One or two plain sentences used as meta description and index excerpt.'
sources_checked: 2026-12-12
---
```

Body conventions (match existing published articles):

- English, roughly 450–700 words, 3–4 reading minutes (estimate ~150–200 words/minute).
- `#` H1 identical to frontmatter title, then a lead that poses the reader's question or decision.
- 2–4 `##` sections. Give the reader a useful question, decision, checklist, or next step — never a
  recap of a feed. Original synthesis only: do not copy wording, distinctive examples, structure,
  screenshots as article content, or arguments from a source. Keep quotations brief, necessary,
  attributed, and linked.
- Separate verified facts from interpretation. Attribute company claims to the company ("Google
  says…", "in Earendil's framing…"); describe studies with method and limits; name uncertainty,
  regional/plan/rollout conditions, and tracker/method disagreements next to the number.
- Use absolute dates wherever recency matters ("December 10, 2026", "checked December 12, 2026").
  Recheck fast-changing facts (prices, rollouts, settings defaults) immediately before review.
- Link primary sources inline next to the claims they support, and end with
  `### Sources and further reading` listing the same sources. Never invent quotations, usage
  figures, customer stories, product behavior, or your own test results. Single-user experience
  posts are labelled as one person's experience, not evaluations.
- Never imply a tool is exact when it is an estimate, a beta is generally available, or a privacy
  setting eliminates all retention. State what the source does and does not establish.
- Categories in use: `AI tools`, `AI infrastructure`, `AI benchmarks`, `Browser platform`,
  `Privacy and security`, `Developer tools`, `Startups`. Reuse these. A new category requires a new
  filter chip in `blog/index.html` (§5) and breaks nothing else.

## 4. Feature images

The build requires `image` + `imageAlt` per post, rendered at 1600×900. Procedure, in order:

1. **Find the source image.** From the linked primary source, take its hero image or `og:image`
   (e.g. `curl -sL <page-url> | grep -o 'property="og:image" content="[^"]*"'`). Vendor announcement
   art, product screenshots from the announcement, and official social cards are all acceptable.
2. **Check relevance and genericness.** Open the image and look at it. If it is generic (a
   parent-company logo for a specific-product story, a stock illustration), skip to step 4.
3. **Adapt it.** Download locally, center-crop to 16:9 if needed, resize to exactly 1600×900, save
   as JPG in `blog/images/<slug>.jpg`. Python/Pillow pattern used successfully:

   ```python
   from PIL import Image
   im = Image.open(src).convert("RGB")          # or seek a good frame for GIFs
   w, h = im.size
   if w / h > 16 / 9:                            # too wide: crop sides
       nw = int(h * 16 / 9); x = (w - nw) // 2
       im = im.crop((x, 0, x + nw, h))
   else:                                         # too tall: crop top/bottom
       nh = int(w * 9 / 16); y = (h - nh) // 2
       im = im.crop((0, y, w, y + nh))
   im.resize((1600, 900), Image.LANCZOS).save(dst, quality=88)
   ```

   For transparency-bearing logos/screenshots, paste onto the site ground `#f4f1e8` instead of
   converting straight to RGB. Verify the saved file's dimensions after conversion.

4. **Recompose around the mark.** If the source image is generic or missing, compose 1600×900
   around the actual company/product mark: download the official logo/wordmark (vendor site,
   press kit, or Wikimedia rendition) and center it large on a plain ground. For
   company-specific issues this beats a from-scratch illustration.
5. **Last resort: hand-made cover.** Only when no relevant source image or mark exists (e.g. a
   journal article), make a typographic/diagram SVG in the site palette (`#f4f1e8` ground,
   `#263d31` ink, `#fffdf7` panels) with `<title>`/`<desc>` for accessibility. Generated imagery
   is the fallback of the fallback.
6. **Alt text.** `imageAlt` must describe the actual image. No apostrophes or other characters
   the renderer escapes (`'`, `"`, `&`, `<`, `>`): the renderer HTML-escapes alt into the article
   page while `scripts/verify-tools.mjs` string-matches the raw alt on both the index card and the
   article page, so an escaped character fails verification. Rewrite possessives ("the Opera
   image", not "Opera's image").
7. Record the image source implicitly via the article's Sources list (the linked primary source is
   the attribution context). Never hotlink.

## 5. Blog list UI (`blog/index.html`)

Current behavior, do not regress: category chips (All + one per category in use, `aria-pressed`),
text search (title/description/category), pagination at 9 per page with Newer/Older + numbered
buttons (`aria-current="page"`), an `aria-live` status line, and an empty-state message. Logic is
`blog/list-filter.js` (progressive enhancement: with JS disabled all cards remain visible and the
pagination nav stays `hidden`). Styling lives in `blog.css` (`.blog-list-controls`,
`.blog-filter-chip`, `.blog-list-search`, `.blog-list-status`, `.blog-list-empty`,
`.blog-pagination`, `.blog-card[hidden]`); buttons are 44px, focus rings are
`outline: 3px solid var(--forest)`, and 650px breakpoint stacks controls full-width.

When publishing (§6), insert each new card by copying the nearest existing `.blog-card` block and
changing href, image src/alt, category, title id (`blog-card-title-<short-id>`), title, excerpt,
date, reading time, and `data-blog-slug`. Card image `src`/`alt` must match `posts.json` verbatim.
Do not re-add article-count filler text near the heading; counts belong only in the live status
line (`Showing X–Y of Z articles`).

## 6. Publishing (only after explicit approval)

A topic choice or a request to "write more" approves drafting, not publishing. Publish only after
the user explicitly approves the batch (e.g. "지금 발행"). Then:

1. Move each draft `blog/drafts/<slug>.md` → `blog/articles/<slug>.md` and change
   `status: draft` → `status: published` (exactly one occurrence per file).
2. Prepend entries to `blog/posts.json` (newest first), field order: `slug`, `title`, `author`
   (`"Boyd"`), `description`, `image`, `imageAlt`, `category`, `datePublished`, `dateModified`,
   `readingMinutes`, `status` (`"published"`), `sources` (`[{title, url}]`).
   `title`/`slug`/`category`/`description` must equal the frontmatter values exactly (watch curly
   apostrophes — safest is to generate entries by parsing the frontmatter programmatically).
   `datePublished` is the **actual publication date** (§7). Generate all of this with a script
   rather than hand-typing 10–20 near-identical JSON blocks.
3. Insert index cards per §5.
4. Prepend the same slugs, in the same order as `posts.json`, to `blogSlugs` in
   `supabase/functions/public-content/index.ts`. Order is load-bearing:
   `verify-tools.mjs` takes the first N single-quoted slugs in that file and deep-equals them
   against `posts.json` order. Run `deno check` on the file afterwards if deno is available.
5. Update `blog/editorial-state.json`: `lastGeneratedAt` = actual generation/publish date,
   `lastBatchSlugs` = the actual slugs just published (append to the same day's list if a second
   batch lands the same day). Never record a batch that was not written and reviewed; never use a
   planner `--record` shortcut as a substitute for doing the work.
6. Do **not** deploy the Supabase function as part of publishing. The allowlist change is local
   until a separately approved deploy; until then, view counts for new slugs will not aggregate.
   Say so in the batch report. Do not commit `dist/`.
7. Run the full verification in §8, update `docs/blog-topic-research-<date>.md` if research was
   appended later, and add/update the `docs/work-plan.md` section for the batch.

## 7. Dates, cadence, and editorial state

- **Never backdate by default.** `datePublished` is the actual manual publication date. Suggested
  planner dates are planning dates only. If asked to spread dates by moving the start earlier so
  posts look one-per-day, refuse the backdating and offer the honest alternative instead: keep the
  extra posts as drafts and publish one per real day (each new post gets that day's real date), or
  publish an approved subset today and schedule the rest the same way. Do not silently comply.
- **Pre-launch exception (owner-directed only).** While the site is pre-launch — no meaningful
  traffic and not yet indexed — the owner may explicitly direct a one-time redistribution of
  archive dates so the seeded catalogue does not look clustered on two days. Only then: record
  the owner's direction, date, and rationale in `docs/work-plan.md` and the research note; assign
  dates evenly descending from the actual publish day in list order (newest first); update
  `datePublished`/`dateModified` in `posts.json` and every card `<time>` together; and flag in
  the batch report that article bodies may still reference later event dates. Once the site has
  launched and has readers/indexing, the no-backdating rule applies again with no exceptions.
- `npm run blog:plan` cadence: `dueCount` scales with days since `lastGeneratedAt`. A user-approved
  batch on a `dueCount: 0` day is allowed (precedent: 2026-12-11/12); it does not retroactively
  justify changing state before the work exists.
- After a batch is published, the planner will compute the next due batch from
  `lastGeneratedAt`; do not edit state merely to make `dueCount` nonzero or zero.

## 8. Verification (every batch, before reporting done)

1. `npm run format` then `npm run format:check`, `npm run lint`, `npm run typecheck`,
   `npm run build`, `npm run verify:tools`. Build output must show the expected file count, SEO
   page count, and blog post count (drafts excluded). Fix failures from a clean re-run; never skip
   hooks or weaken lint/format/typecheck config to pass.
2. RSS/sitemap: `grep -c '<item>' dist/feed.xml` equals the published post count; `grep` each new
   slug in both `dist/feed.xml` and `dist/sitemap.xml`.
3. Runtime: serve the built output, e.g. `python3 -m http.server 4173 --bind 127.0.0.1 --directory dist`
   in a background shell, then `curl` the blog index, every new article URL, `/feed.xml`, and every
   new image for HTTP 200. (The repo dev server `scripts/dev.mjs` serves sources, not `dist/`, so
   rendered article pages 404 there — use a `dist/` server for checks.) Tell the user the URL and
   stop the server only when asked.
4. Visual: screenshot the blog list and at least one new article at 1440px and 390px with the
   design-taste skill's `shoot.mjs` (`--url dist/blog/index.html --root dist --w <width>
--profile .taste-skill/chrome-shoot-blog --no-tiles`), and actually view the captures (cards,
   feature image, deck paragraph matches the post description). For list-filter changes, also run
   a headless-Chrome interaction pass (initial 9-per-page state; one category click; one search
   term; page 2 via Older; a no-match term) and record visible counts.
5. Record results (commands, counts, screenshot paths, caveats, deploy/commit status) in
   `docs/work-plan.md` under the batch section before the final report. Report un-verified items
   as un-verified; never claim a deploy, commit, or screenshot that did not happen.

## 9. Common pitfalls (each has bitten a real batch)

- Apostrophe (or `&`, `"`) in `imageAlt` → renderer escapes it → `verify-tools` alt match fails.
  Rewrite the alt without possessives.
- Allowlist order ≠ `posts.json` order → `verify-tools` deep-equal fails with confusing
  `null`/`86400`/`no-store` captures from nearby string literals.
- Frontmatter vs `posts.json` mismatch (curly apostrophes, trailing spaces) → build throws
  "does not match its blog/posts.json metadata". Generate entries from frontmatter.
- New category without a chip button in `blog/index.html` → category unreachable from the filter.
- Drafts or `articles/` copied into `dist/` → the build removes both dirs after copying and
  renders only `status: published` articles with matching metadata; a stray draft in `articles/`
  breaks the build by design.
- Template deck replacement: `scripts/render-blog-posts.mjs` replaces the template's description
  sentence (also in a line-wrapped form). Do not edit that sentence in
  `blog/browser-native-document-tools/index.html` without updating the renderer.
- `datePublished` in the future relative to `today` is filtered out of sitemap generation —
  another reason scheduled posts must wait for their real day.
- Committing `dist/`, `node_modules/`, or `.taste-skill/` artifacts; photograph credits already in
  the footer cover Pexels photos only.
