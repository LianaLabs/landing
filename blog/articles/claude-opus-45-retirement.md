---
status: published
title: 'Claude Opus 4.5 Retires January 22, 2027: A Migration Checklist'
slug: 'claude-opus-45-retirement'
category: 'AI tools'
description: 'Anthropic deprecated Claude Opus 4.5 on November 23, 2026. It retires January 22, 2027 on most platforms (later on Bedrock), after which requests fail — what to change, and where.'
sources_checked: 2026-12-12
---

# Claude Opus 4.5 Retires January 22, 2027: A Migration Checklist

Model deprecations rarely announce themselves loudly enough. Anthropic's November 23, 2026 changelog entry is short and worth acting on: **Claude Opus 4.5 is deprecated and retires on January 22, 2027** on the Claude API, Claude Platform on AWS, Claude Models on Google Cloud (Anthropic managed), and Microsoft Foundry. After that date, requests to Opus 4.5 on those platforms fail.

Two platform exceptions matter. AWS lists **May 23, 2027** for Amazon Bedrock. Claude Models on Google Cloud (Google managed) and Bedrock set their own schedules, so dates there can differ — check your platform's documentation rather than assuming the January date.

## The change itself

On the Claude API, Anthropic's instruction is mechanical: change the model ID from `claude-opus-4-5-20251101` to `claude-opus-5-5` in your requests. Other platforms use their own model IDs. The changelog links Anthropic's Opus 5.5 migration guide for the less mechanical parts — behavior changes to test before retirement, not just a string to swap.

Anthropic also notes the human layer: change Opus 4.5 anywhere you set it yourself, and ask your administrator to change any model they set on your behalf.

## A checklist that fits in an afternoon

1. **Find every reference.** Grep code, config, prompts, eval harnesses, cached responses, and documentation for `claude-opus-4-5` and `opus-4-5` in any casing. The references that break deploys are the ones in cron jobs and notebooks.
2. **Confirm your platform's date.** January 22, 2027 is not universal: Bedrock players get until May 23, 2027 per AWS, and Google-managed deployments follow Google's schedule.
3. **Run your evals against the replacement.** Model swaps change refusal behavior, formatting, and cost; the migration guide lists changes to test. A week's-old eval result for the old model tells you little.
4. **Staging first, then flip the ID.** Keep the change to a one-line diff per surface so rollback is trivial if the new model misbehaves on your traffic.

Deprecation notices are cheap insurance against a hard failure on a random Thursday in January. The teams that get hurt by retirements are almost never the ones without a migration path — they are the ones with a forgotten cron job.

### Sources and further reading

- [Claude changelog: Claude Opus 4.5 is now deprecated (November 23, 2026)](https://claude.com/changelog/claude-opus-4-5-is-deprecated)
- [Claude Platform migration guide](https://platform.claude.com/docs/en/models/opus-5-5/migration-guide)
