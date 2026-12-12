---
status: published
title: 'Claude Tag Is Now Generally Available in Slack'
slug: 'claude-tag-slack-ga'
category: 'Startups'
description: 'Claude Tag lets a team tag @Claude in Slack to triage alerts, draft pull requests, and answer data questions. Controls, billing, and the organizations it is not available to.'
sources_checked: 2026-12-12
---

# Claude Tag Is Now Generally Available in Slack

The most durable enterprise AI interface so far is not a new app. It is a mention in the chat tool your team already lives in. Claude Tag reached general availability in Slack on December 8, 2026: tag @Claude in a thread and hand it work — triage an alert, investigate a bug report, answer a data question, draft a pull request — where your team already talks.

Anthropic says more than 20,000 organizations in over 100 countries use Claude Tag weekly (the company's figure, checked December 12, 2026). The interesting part of the launch post is not the usage number. It is how much of the page is devoted to control surfaces.

## What it does in a channel

Claude Tag reads channel context and decides when to step in; it keeps per-channel notes members can correct, can be instructed in plain language to take on specific roles, and can stay silent unless mentioned if your team sets the channel to "Only when @-mentioned." With GitHub connected, an engineering team can report a bug and get a draft pull request back; with a warehouse connected, anyone can ask a data question and get a query plus a chart.

Anthropic's flagship use case is incident response: teams set Claude Tag to watch alerts, and it typically replies in under a minute. About four in five of its incident investigations start without anyone tagging it, the company says. It quotes Carvana saying alert volume in one channel dropped 56% as recurring root causes were addressed — a customer claim relayed by the vendor, worth more as a deployment pattern than as a measured result.

## Controls and billing, briefly

- **Least access by design.** Claude Tag starts with no access to external systems. Admins choose which channels share each connector; Anthropic-hosted channel sessions run in a sandbox, and admin credentials are not placed in it. Actions taken with a member's own connectors are recorded under that member's name in audit logs, and service accounts can make automated work attributable to Claude itself.
- **Search boundaries.** By default Claude can search public channels it is not in (not private ones); an Owner can limit that.
- **Billing.** No per-seat charge for adding Claude to Slack. Channel and group DM work bills by usage under spend limits; one-to-one DMs bill to that person's seat.
- **Availability limits.** Team and Enterprise plans. Not available to organizations with zero data retention, customer-managed encryption keys, or the HIPAA configuration, and not covered by the BAA — Anthropic is explicit that it is for work not involving protected health information.

For a small team evaluating this, Anthropic's own suggestion is the right trial shape: start in one busy triage or on-call channel, watch what it does untagged, and decide from the audit log whether the autonomy matches your tolerance. The technology question (can it investigate?) is mostly answered by the demo. The organizational question (who owns watching the watcher?) is the one the controls exist for.

### Sources and further reading

- [Anthropic: Claude Tag is now generally available in Slack (December 8, 2026)](https://claude.com/resources/articles/claude-tag-generally-available-in-slack)
