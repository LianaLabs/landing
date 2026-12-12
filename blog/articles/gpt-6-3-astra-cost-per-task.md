---
status: published
title: 'GPT-6.3 Astra: One Point Behind, About a Quarter of the Cost per Task'
slug: 'gpt-6-3-astra-cost-per-task'
category: 'AI benchmarks'
description: 'Artificial Analysis places GPT-6.3 Astra one point behind Claude Fable 5.2 on its Intelligence Index, at roughly a quarter of the cost per task. The cheaper answer also guesses more often.'
sources_checked: 2026-12-12
---

# GPT-6.3 Astra: One Point Behind, About a Quarter of the Cost per Task

Leaderboards invite a simple reading: find the top row, buy it. OpenAI’s GPT-6.3 Astra, analysed independently by Artificial Analysis on December 11, 2026, makes that reading harder — in an instructive way. At maximum effort, Astra scores 64 on the Artificial Analysis Intelligence Index, one point behind Claude Fable 5.2 at 65. Its cost per task on the same index is $6.13, against $26.54 for Fable 5.2: roughly four times cheaper, using about six times fewer output tokens.

One point of index score, a quarter of the price, and — the part the headline leaves out — a higher rate of confident wrong answers. That combination is the real story, because it turns model selection from a ranking question into a budgeting question.

## Separate the vendor table from the independent one

OpenAI’s own announcement (checked December 12, 2026) tables Astra against Claude Opus 5.5, Claude Fable 5.2, and Gemini 4 Neon across benchmarks including Terminal-Bench 4.1, where OpenAI reports Astra ahead at 67.3% and describes the cost as one-tenth of Fable’s per task **on that benchmark**. Those are OpenAI’s chosen workloads and effort settings. They are useful evidence, but they are not the same measurement as Artificial Analysis’s index, and the two cost figures — one-tenth, one-quarter — should not be averaged or swapped.

Artificial Analysis’s analysis is the independent check here, and it is not a coronation either. It puts four of Astra’s effort levels on its cost-per-task Pareto frontier, notes that $4.28 of Astra’s $6.13 cost per task is input and cache tokens rather than reasoning and answer tokens (long agentic contexts are expensive before the model says anything), and gives Astra the lead in Terminal-Bench-Science and knowledge-work measures. Pricing context from the same analysis: Astra holds GPT-6.2 Astra’s API prices below 272K input tokens ($8 input / $40 output per million tokens), with tiered pricing above that threshold.

## The cheaper model guesses more

The weakness Artificial Analysis flags is abstention. On its AA-Omniscience measure, which rewards a model for admitting it does not know, Astra’s hallucination rate rose five points to 64%, above both its predecessor and Fable 5.2 at 59%. Artificial Analysis’s explanation is behavioural rather than mysterious: Astra knows slightly less on this measure but abstains less often, so more of its answers are confident guesses that turn out wrong. It also slipped one point on AutomationBench-AA, to 76%.

For a buyer, that reframes the discount. A model that is four times cheaper per task but needs more checking on factual questions may not be four times cheaper per _accepted_ answer. Human review time is a real cost line, and it does not appear in any leaderboard.

## “Give it more time” is not free either

Astra’s headline feature is persistent mode: up to 24 hours of work on a single request in Codex and the Responses API. OpenAI reports internal gains from extra time — for example 78.5% versus 67.3% at max effort on a set of difficult mathematical research problems. Artificial Analysis tested persistent reasoning with deadlines set to each evaluation’s time limit, often well under 24 hours, and found a mixed result: a three-point coding gain over max effort, but four points **below** max effort on Terminal-Bench-Science, at roughly three times the cost of max effort. Its overall index score in persistent mode, 63, sits between the xhigh and max effort levels.

Extra time helps some tasks and hurts others, and it bills by the token throughout. “Let it run longer” is a budget decision, not a quality guarantee.

## How to use the one-point gap

If you are choosing between Astra and a frontier rival this month, the one-point index gap is the least interesting number in the release. Ask instead:

- At which effort level will we actually run this, and what is the cost per task _there_?
- How often does the model answer when it should abstain, and what does checking cost us?
- Does the workload reward long autonomous runs, or does it punish them?
- What does the bill look like after cache and input tokens, not just output?

Astra at a quarter of the cost per task is a serious offer. It is also an offer to do more of the verifying yourself. Whether that trade is good depends on your tasks — which is exactly the question a single leaderboard rank cannot answer.

### Sources and further reading

- [OpenAI: Introducing GPT-6.3 Astra (checked December 12, 2026)](https://openai.com/index/introducing-gpt-6-3-astra/)
- [Artificial Analysis: GPT-6.3 Astra is 1 point behind Claude Fable 5.2 at ~4x lower Cost per Task (December 11, 2026)](https://artificialanalysis.ai/articles/gpt-6-3-astra-new-number-two-intelligence)
