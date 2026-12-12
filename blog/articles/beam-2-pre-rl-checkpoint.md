---
status: published
title: "Reflection's Beam 2.0 Pre-RL Checkpoint Jumps 13 Points"
slug: 'beam-2-pre-rl-checkpoint'
category: 'AI benchmarks'
description: 'Artificial Analysis evaluated Reflection’s Beam 2.0 checkpoint before reinforcement learning: Intelligence Index 31, up 13 from Beam 1.0, with the largest gains in coding, science, and knowledge work.'
sources_checked: 2026-12-12
---

# Reflection's Beam 2.0 Pre-RL Checkpoint Jumps 13 Points

Artificial Analysis published an evaluation on December 11, 2026 of a **pre-RL checkpoint** of Reflection's upcoming Beam 2.0 model — deliberately not the finished model, but a snapshot taken before reinforcement learning, which makes it a useful look at where a training run's gains come from.

The headline: Beam 2.0 scores 31 on the Artificial Analysis Intelligence Index, **+13 points over Beam 1.0**, with gains concentrated in agentic work rather than general chat polish.

## Where the gains are

- **Agentic coding.** Terminal-Bench 4.1 rises from 3% to 36%; FrontierCode-AA 2.0 from 5% to 19%.
- **Scientific work.** Terminal-Bench-Science rises from under 1% to 23% — the second-highest score Artificial Analysis has recorded for an open-weights model, behind Kimi K3.1 Pro at 34%.
- **Knowledge work.** AA-Briefcase Elo rises from 976 to 1,595, placing it third among open-weights models in that evaluation, behind Kimi K3.1 Pro (1,667) and Amazon Ergo (1,630), and ahead of DeepSeek V4.1 Flash 1017 (1,570).
- **Cyber capability.** The Artificial Analysis Cyber Index rises from 34 to 47, with gains on all three component evaluations (CWE-Bench-AA 49%→60%, CyberGym-E2E-AA 45%→64%, DeepsecBench-AA 7%→16%) — measured here as defensive capability benchmarks.

## How to read a pre-RL number

Three cautions, all structural. First, this is a checkpoint, not a release: RL normally moves these scores again, in either direction, and Reflection has not shipped this artifact as a product. Second, the comparison is against Beam 1.0 and the open-weights field as Artificial Analysis has measured it — a model's rank depends on who else has been evaluated, and AA notes its Terminal-Bench 4.1 score is second among _US_ open-weights models behind Amazon Ergo's 49%. Third, benchmark jumps from near-zero baselines (3% → 36%, <1% → 23%) can reflect capability thresholds being crossed rather than uniform improvement; the absolute scores still trail the frontier proprietary models covered in earlier posts on this site.

What the snapshot does establish: Reflection's pretraining-stage model already does multi-step coding and knowledge work at a level its predecessor could not, and the remaining RL stage is where the interesting question — does it hold, or sharpen into narrower behavior? — will be answered.

### Sources and further reading

- [Artificial Analysis: Evaluating a Beam 2.0 Pre-RL Checkpoint (December 11, 2026)](https://artificialanalysis.ai/articles/beam-2-0-pre-rl-checkpoint)
