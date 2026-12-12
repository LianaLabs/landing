---
status: published
title: 'CalendarBench Tests Whether a Model Can Run a Calendar Five Times in a Row'
slug: 'aa-calendarbench-consistency'
category: 'AI benchmarks'
description: 'Artificial Analysis’ CalendarBench runs 13 chaotic executive-calendar days five times each and counts a scenario only when all five runs pass. Consistency, effort, and tool design separate the models.'
sources_checked: 2026-12-12
---

# CalendarBench Tests Whether a Model Can Run a Calendar Five Times in a Row

Would you trust a frontier model with your calendar? The honest version of that question is not "can it do it once?" but "will it do it right every time, including the time it must not leak whose medical appointment you moved?" Artificial Analysis announced **AA-CalendarBench** on December 10, 2026, built around exactly that distinction.

Each of its 13 scenarios is one working day for a different person, starting with conflicts and double-bookings. The model must search email, a CRM, private notes, and other people's calendars for the facts that settle each clash, make the calendar changes, and explain every change to the people affected. Calendar changes are graded by replaying tool calls on a fresh calendar; emails are graded by a rubric judge plus a secret-leak check. A run passes at 90% of its 24–49 checks with no hard fail.

## The headline metric is pass^5

The headline score is the share of scenarios passed on **all five runs** (pass^5). Four models at maximum effort — GPT-6.2 Astra, Claude Opus 5.5, Claude Fable 5.2, and Claude Sonnet 5.5 — each pass 84.6% of scenarios on all five runs. Mean scores agree at the top; pass^5 separates the field: Tencent Hy4 averages 68% yet passes only 7.7% of scenarios five times in a row, while Muse Ember 1.1 (max) is the cheapest model to pass any scenario on all five runs, at $0.03 per task for 30.8%.

Consistency data makes the point viscerally: Claude Fable 5.2 (max) scores 91% on each of its five runs of a scenario, while GPT-6 Luna (max) ranges from 28% to 71% across its five runs of the same kinds of days. The scenarios, tool harness (Stirrup, with Google Calendar/Gmail-style MCP tools), and judging method are documented in AA's methodology; the scenarios themselves are private.

## Effort and tools move the needle

More reasoning effort raised pass^5 for most models tested at two levels (7 of 12 improved, 5 tied); the extreme case is Claude Sonnet 5.5, whose pass^5 rises from 7.7% at high effort to 84.6% at max, using about 8× the reasoning tokens. Tool design mattered independently: with simpler, task-built tools instead of Google-style ones, Claude Haiku 5.5's mean score rose from 42% to 56% and GPT-6 Luna's from 48% to 60% in AA's paired comparison.

For anyone delegating a calendar to an agent, the practical reading is: judge by worst-case consistency over repeated runs, budget reasoning effort deliberately, and simplify the tool surface before blaming the model. A personal agent that mishandles Tuesday is not worth using, however brilliant its Monday was.

### Sources and further reading

- [Artificial Analysis: Can a model run a calendar consistently — AA-CalendarBench v0.1 (December 10, 2026)](https://artificialanalysis.ai/articles/aa-calendarbench)
