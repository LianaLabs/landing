---
status: published
title: 'Meta Launches Muse in Korea With Local Service Integrations'
slug: 'meta-muse-korea'
category: 'AI tools'
description: 'Meta’s personal agent Muse launched in Korea on December 10, 2026 with a segregated VM design, approval before sensitive actions, Instagram integration, and Korean shopping, travel, and delivery partners.'
sources_checked: 2026-12-12
---

# Meta Launches Muse in Korea With Local Service Integrations

Meta launched its personal AI agent **Muse** in Korea on December 10, 2026, available from launch on iOS and Android apps and at muse.ai, with core features free and a paid subscription for heavier use. The regional launch is the interesting part: Muse's pitch in Korea is not a chatbot in a new app, but an agent wired into Korean daily-life services — and designed, at least on paper, around permission boundaries.

## How Meta says the boundaries work

Per Meta's Korean announcement (checked December 12, 2026), Muse runs in a dedicated cloud virtual machine, **Muse Secure VM**, with credentials kept in a separate credential store that Muse itself cannot read — specifically, Meta says Muse cannot see passwords or payment information. A separate security agent, isolated at system level, checks whether Muse's actions and external transmissions stay within the permissions the user granted.

Other stated controls: sensitive actions such as sending email present their content for approval first; app permissions can be scoped per action (read email without send permission, for example); and access can be changed or revoked at any time. Long-running tasks continue after the app is closed, with notifications before important steps such as payment. These are Meta's design claims; the test is whether the approval moments actually appear in everyday use.

## The Korean integrations

At launch, Meta lists Korean partners including 11th Street, MyRealTrip, Musinsa/29CM, Socar, Yogiyo, Genie Music, CJ OnStyle, CJ Olive Young, and Gmarket, alongside global services such as Agoda, AliExpress, and Spotify. In Meta's examples, that means comparison-shopping lists, travel searching, and delivery or playlist recommendations handled through the agent rather than app-hopping.

Instagram is the other pillar: saved posts can feed weekend plans, DM drafts can be prepared from connected messages, and Meta says a share-to-Muse button for posts and reels is coming soon. A **Spaces** feature builds a dedicated in-app space from a spoken request — Meta's example is a trip-planning space collecting flights, stays, and a day-by-day itinerary.

## What to check before delegating

1. Connect one low-risk service first and read the permission screen literally — what is read-only, what can act.
2. Try a task with an approval gate (sending a message) and see whether the preview actually shows recipients and content.
3. Revoke a connection once, deliberately, and confirm the agent loses access immediately.

An agent that can shop, book, and draft messages on your behalf is only as trustworthy as its refusal and approval edges. Meta's Korean launch is a good test case precisely because the integrations are local and concrete.

### Sources and further reading

- [Meta Newsroom Korea: Meta의 개인 AI 에이전트 ‘Muse’ 한국 출시 (December 10, 2026)](https://about.fb.com/ko/news/2026/12/meta-muse-launch-in-korea/)
