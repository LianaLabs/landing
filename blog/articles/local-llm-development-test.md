---
status: published
title: 'One Developer Tested Local Qwen4 Against a Hosted Frontier Model'
slug: 'local-llm-development-test'
category: 'AI tools'
description: 'In one self-test, a local Qwen4 matched a hosted model on planning speed but needed 10 corrections to its 4 during implementation. Where the local model actually lost time, in the author’s numbers.'
sources_checked: 2026-12-12
---

# One Developer Tested Local Qwen4 Against a Hosted Frontier Model

"Could a local model replace the frontier model in my daily workflow?" Mikael at Klabbet ran the experiment on a real work task — frontend and backend together, which he estimated at 1–2 hours with his normal AI-assisted flow (6–8 hours without AI) — and published the timings on December 7, 2026. One developer, one task, one week: read it as a case study, not a benchmark.

## Planning: a draw

Given the same prompt, local Qwen4 35B A3B (3B active parameters) planned in 4 minutes 30 seconds; Copilot's auto-routed GPT Terra 6.1 took 5 minutes. The author judged the local plan almost as good — with one gap: it missed security considerations the hosted model included.

## Implementation: corrections decide it

Generation speed was comparable. Everything else was not:

| Model                  | Implementation time | Corrections needed |
| ---------------------- | ------------------- | ------------------ |
| Qwen4 35B A3B (local)  | 89 minutes          | 10                 |
| GPT Terra 6.1 (hosted) | 58 minutes          | 4                  |

The author's diagnosis is the transferable lesson: the local model was not worse at writing code, it was worse at _filling in the blanks_ in underspecified requirements. His prompt assumed things; the hosted model filled the gaps the way he wanted, the local model guessed differently, and each wrong guess cost a correction round. A Copilot Review pass then found 0 issues in the hosted result and 2 security issues in the local one — tracing back to the security items missing from the local plan. He notes the review itself may be biased, since Copilot Review runs on GPT models.

## His conclusion, and its limits

Cost: 202 credits, about $2, for the hosted run versus "free" local inference on a $6,000 laptop he pointedly tells readers not to ignore. His verdict is hybrid: "Use GPT for planning and Qwen4 for implementation" — or, equivalently, spend the saved minutes writing requirements precisely enough that a cheaper model stops guessing.

Generalizing from one task by one developer would be a mistake, and the author frames it as a question answered for his workflow. But the mechanism he identifies travels: when generation speed equalizes, requirement quality becomes the bottleneck — and that is a cost you pay in prompt-writing time instead of token spend.

### Sources and further reading

- [Klabbet: Local LLM Development is here? (December 7, 2026)](https://blog.klabbet.com/2026/12/07/local-llm-development-is-here/)
