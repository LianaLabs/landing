---
status: published
title: 'Baton Puts Four Coding CLIs in One Local Workspace'
slug: 'baton-coding-workspace'
category: 'Developer tools'
description: 'Baton is a local-first workspace that reads existing Claude Code, Codex, Antigravity, and OpenCode sessions, shares project memory across them, and keeps approvals and worktrees in one browser UI.'
sources_checked: 2026-12-12
---

# Baton Puts Four Coding CLIs in One Local Workspace

If you subscribe to more than one AI coding tool, the waste is familiar: one CLI's session ends where another's begins, quota sits unused in the tool you are not looking at, and every approval request waits in whichever terminal you forgot to check. **Baton** is an open-source (MIT), local-first workspace that tries to sit above Claude Code, Codex, Antigravity, and OpenCode at once — reading the sessions those CLIs already write, and continuing them in one browser UI.

The author's Show GN post (December 2026) and repository README are the sources checked here; Baton is a young project (the repository showed a handful of stars on December 12), and the author is candid that Windows and macOS installs may carry bugs he has not caught, since he develops mainly on Linux/WSL.

## What it actually does

- **One session hub.** Existing sessions from all four CLIs are collected automatically and continued in a chat UI with diffs, photo attachments, and structured question cards. Backends beyond subscriptions — API keys, Bedrock, Vertex, corporate gateways, local models — are supported.
- **Shared project memory.** Decisions, conventions, and running dev-server details are extracted per project and shared across the four CLIs, including while a long task runs in the background.
- **Parallel work without collisions.** Sessions can branch into isolated Git worktrees (with automatic `.env` copying), so several agents can work one repository at the same time; a _Needs you_ inbox gathers permission requests, questions, and rate limits, and a conversation can be handed off to another CLI when a limit hits.
- **Phone access without a cloud relay.** A PWA over your private Tailscale network gives push alerts, approvals, photos, dev-server previews, and a web terminal. The server is a plain local Node.js process (Node 22.13+, five runtime dependencies, one local SQLite file), binds to `127.0.0.1` by default, and validates Host/Origin/CSRF on its APIs — the security posture is described as local-first throughout, with no cloud relay, so your computer and Baton must stay running.

## Where it sits among similar tools

The author compares Baton with Orca (a desktop app with terminal splits) and Herdr (a Rust `tmux`-style multiplexer): pick those if terminal-first speed is the point. Baton's bet is the opposite end — a zero-build browser cockpit with chat-shaped approvals, cross-CLI memory, and mobile control, tuned for what he calls vibe coding but with worktree isolation and limits handling for larger projects.

Try it the way the author suggests: one-click CLI setup first (or just open it against CLIs you already use, whose existing sessions appear immediately), then one parallel-worktree task where two CLIs would otherwise collide. The multi-CLI memory is the feature to judge — if a decision made with Claude is still honored an hour later in Codex, the workspace is doing its job.

### Sources and further reading

- [SongKye/baton repository (checked December 12, 2026)](https://github.com/SongKye/baton)
- [Show GN: Baton announcement (GeekNews topic 38832)](https://news.hada.io/topic?id=38832)
