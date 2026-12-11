# Blog editorial and publishing workflow

- Language: English, matching the rest of the site.
- Coverage: browser and web-platform changes, useful software, AI infrastructure, and relevant technology news.
- Publish manually after editorial review. There is no automatic publishing job.
- Plan a minimum batch of three posts per week. Before drafting, run `npm run blog:plan`; it calculates the elapsed days since `blog/editorial-state.json` was last updated and scales the batch to the gap. It also suggests evenly spaced dates in `Asia/Seoul`.
- Create the number of sourced drafts the planner reports. After those drafts are written, reviewed, and added to `blog/posts.json`, update `lastGeneratedAt` and `lastBatchSlugs` in `blog/editorial-state.json`. Do not record a batch that was not generated.
- Do not backdate publication. Suggested dates are planning dates; `datePublished` is the real manual publication date.
- Each article must distinguish confirmed facts from analysis, link to relevant primary sources, and state when support or platform behavior was checked. Do not invent statistics, quotes, product behavior, or breaking news. If current-source research is unavailable, write an evergreen explainer or leave the item as a draft.
- Use the repository writing skill at [`.agents/skills/blog-writing/SKILL.md`](../.agents/skills/blog-writing/SKILL.md). Search public discussion on Instagram, X, Threads, GeekNews, and relevant communities for topic leads, but treat social posts as signals—not evidence of prevalence or truth. Recheck the underlying claim against primary sources and preserve the post URL/date in a research note.
- Prefer broad, practical reader value beyond startups and software teams. Drafts belong in `blog/drafts/`; add pages to `blog/posts.json`, the index, RSS, and sitemap only after review and an explicit publishing decision. Do not change editorial state when `npm run blog:plan` says `dueCount: 0`.
- Never copy source wording, structure, examples, or media. Clearly distinguish facts, vendor claims, independent findings, analysis, and uncertainty; recheck fast-changing rollout and privacy details before publication.
- `blog/posts.json` is the published metadata source for RSS and sitemap generation. Article pages, the blog index, and structured data must agree with it.
- Published English Markdown source lives in `blog/articles/`; the site build renders it into static article pages. Keep unpublished drafts in `blog/drafts/` and out of `blog/posts.json`.
- Run `npm run build` after publication metadata or pages change. The build generates RSS, robots, sitemap, canonical/Open Graph/Twitter metadata, and common organization/site structured data. Set `SITE_ORIGIN` to the production origin at deployment time.
