# Liana Labs blog-writing skill

Use this skill when finding topics, researching, drafting, editing, or publishing a Liana Labs blog
post. The published site and its workflow are static, English-language, source-led, and manually
reviewed.

## Topic research

1. Run `npm run blog:plan` before planning a batch. Its `dueCount` is a cadence recommendation, not
   permission to publish. If it is zero, do not record a batch or change `blog/editorial-state.json`
   just to make the planner due.
2. Search public discussions and trend signals across Instagram, X, Threads, GeekNews, and relevant
   communities or news sources. Do not post, react, follow, message, or use private content.
3. Keep a research note with the date checked, platform, direct URL, post date, and what the signal
   actually says. If a stable post URL is unavailable, label that limitation and recheck before using
   the signal in a published article.
4. Treat social posts, votes, and comments as leads—not evidence of broad adoption, truth, or
   causation. Never turn a few visible reactions into a statistic or consensus claim.
5. Verify product behavior, dates, rollout, eligibility, and technical claims against a primary
   source: official documentation, release notes, standards, source code, or a clearly identified
   original study. Record when that source was checked. Use independent sources for context where
   useful, and disclose vendor sponsorship or study limitations.
6. Prefer topics that help people outside the software industry too: learning, accessibility,
   household and community organization, privacy, consumer decisions, and practical ways to test
   everyday digital services. Explain specialized terms the first time they appear.

## Drafting and editing

- Write in English in a clear, practical voice. Give the reader a useful question, decision, checklist,
  or next step—not a recap of a feed.
- Make the article an original synthesis. Do not copy wording, distinctive examples, structure,
  screenshots, or arguments from a source. Keep quotations brief, necessary, attributed, and linked.
- Separate verified facts from interpretation. Attribute company claims to the company; describe
  studies with their method and limits; label uncertainty and regional, plan, or rollout conditions.
- Use absolute dates where recency matters. Recheck fast-changing facts immediately before review
  and publishing. If a claim cannot be verified, remove it or make the piece evergreen.
- Link primary sources next to the relevant claims and include a concise “Sources and further
  reading” list. Do not invent quotations, usage figures, customer stories, product behavior, or
  testing results.
- Do not imply a tool is exact when it is an estimate, a beta is generally available, or a privacy
  setting eliminates all retention. Explain what the source does and does not establish.
- Drafts live under `blog/drafts/` and are not published metadata. Add a page to `blog/posts.json`,
  the blog index, RSS, and sitemap only after editorial review and an explicit decision to publish.
- Do not backdate publication. `datePublished` is the actual manual publication date, not a
  suggested planner date.

## Final checks

- Check every link and date, confirm the article matches its page metadata and structured data, and
  read the article for copied phrasing and unsupported claims.
- Run `npm run build` and `npm run verify:tools` after changing published pages or metadata.
- Update `blog/editorial-state.json` only after the generated batch has actually been written and
  reviewed. Record the actual slugs; never run the planner’s `--record` shortcut before that work is
  complete.
