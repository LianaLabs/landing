---
status: published
title: 'Cloudflare CLI 1.0 Replaces Wrangler as the Default'
slug: 'cloudflare-cf-cli-1-0'
category: 'Developer tools'
description: 'Cloudflare CLI (cf) 1.0 is generally available with 2,900+ API-generated commands, typed cloudflare.config.ts, and a one-command Wrangler migration. What changes and what breaks from the release candidates.'
sources_checked: 2026-12-12
---

# Cloudflare CLI 1.0 Replaces Wrangler as the Default

Cloudflare CLI (`cf`) reached general availability on December 8, 2026, and Cloudflare now recommends it as the default CLI for all new and existing projects — a direct succession to Wrangler, the tool this site's own deployment preview uses. The pitch is breadth plus agent-friendliness: more than 2,900 commands generated from the Cloudflare API schema, structured JSON on standard output with prompts and progress on standard error, and `--dry-run` previews on API commands.

## The headline change is the config file

`cloudflare.config.ts` replaces `wrangler.jsonc`. Cloudflare's argument is that typed configuration is checked in your editor and through your coding agent's language server before deployment, binding types are inferred from your Worker entrypoint, and modes (`mode`, `isPreview`) replace duplicated per-environment blocks. It is real TypeScript — imports, helpers, environment variables — instead of a static file plus templating scripts.

Build and deploy integrate with the Vite plugin 2.0 (Vite 8 with the Rust-based Rolldown bundler), while existing non-Vite projects keep building through Wrangler's esbuild bundler. `cf build` writes a standardized artifact to `.cloudflare/output/v1/` that deploy commands consume with `--prebuilt`, so CI builds once and deploys without rebuilding.

## Migration is one command — with breaking changes attached

`cf migrate --dry-run` previews, then `cf migrate` converts the Wrangler config, keeps names, bindings, IDs, and routes, and lists manual leftovers. Cloudflare documents the sharp edges for release-candidate upgraders, which are the part to read before migrating a production project:

- Deploy commands now fail on account mismatch between `CLOUDFLARE_ACCOUNT_ID` and the account recorded in Build Output.
- `cf migrate` takes a Wrangler path via `--wrangler-config`; `--bundler` and `--no-install` are gone, and `cf init workers` was removed in favor of plain `cf init`.
- Several generated API commands were renamed without compatibility aliases (for example `cf dns records batch` → `cf dns records bulk-apply`, and a batch of `cf vectorize` renames).
- Requirements rise: Node.js LTS latest or newer, `@cloudflare/vite-plugin` 2.0+ for Vite projects, Wrangler 4.163.0+ where Wrangler still builds.

## Whether to move now

For a greenfield Worker, starting on `cf` is the path Cloudflare is paving: typed config, agent-discoverable commands (`cf cli search`, `cf schema`), and docs search from the terminal. For an existing Wrangler project, the migration command plus a `--dry-run` deploy in CI is a contained experiment — and the rename list above is exactly the checklist to grep your scripts and workflows against.

### Sources and further reading

- [Cloudflare Developers: Cloudflare CLI (cf) 1.0 is now generally available (December 8, 2026)](https://developers.cloudflare.com/changelog/post/2026-12-08-general-availability/)
