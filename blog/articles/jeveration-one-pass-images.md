---
status: published
title: 'Jeveration Generates a 512px Image in One Forward Pass'
slug: 'jeveration-one-pass-images'
category: 'AI tools'
description: 'Jeveration freezes a vision-language model and asks it for one decision that fixes all 128 image codes at once: 78ms per 512px image on one H200, from the authors’ measurements.'
sources_checked: 2026-12-12
---

# Jeveration Generates a 512px Image in One Forward Pass

Autoregressive image models generate token by token; diffusion models denoise step by step. Jeveration, from National University of Singapore researchers (project page checked December 12, 2026), removes the sequence: a frozen vision-language model returns one typed decision in which all 128 codes of a 512×512 image are chosen in parallel, in a single forward pass. The authors report 78 milliseconds end to end on one H200 GPU, decoding included, at batch size one.

## The hard part is coherence, not speed

One prompt admits many valid images, so independently sampled codes tend to disagree with each other — their examples show a portrait whose regions do not fit together. Jeveration's fix is a shared random state drawn once per image and conditioning every position, so each draw yields a different but coherent whole.

Training that behavior took two phases, because a model trained directly on target images learns to ignore the random state. Phase one learns the distribution over discrete image codes by filling in masked codes; phase two turns random states into whole images, guided by the first-phase model as judge. At inference only the second phase runs: one forward pass.

## One checkpoint, three tasks

The same frozen Qwen3.5-4B backbone (with shared LoRA adapters and task heads) also does image-to-image generation — edge maps and depth maps to images, colorization, style transfer — in a reported 91.7ms, and dense prediction (segmentation, depth, surface normals) on NYUv2 at a reported 67.7 mIoU, comparable in the authors' comparison to dense-only models trained from the same backbone.

On quality, the headline numbers are the authors': GenEval 0.74, 98× and 122× faster than Janus-Pro-1B and Janus-Pro-7B respectively in their latency comparison, and 0.11 GenEval above four-step Show-o Turbo-512 at the same resolution. Ablations on the project page report that removing the correction target lowers HPSv2.1 at similar GenEval, that the two image-head branches together beat either alone, and that joint training across tasks costs little text-to-image quality. All figures are batch-1, single-H200, author-measured — the right way to read them is "this paradigm is worth watching," not "this replaces your image pipeline."

Code, weights, and a demo are linked from the project page for anyone who wants to check the 78ms claim on their own hardware.

### Sources and further reading

- [Jeveration project page (checked December 12, 2026)](https://carol-lyh.github.io/Jeveration/)
- [Jeveration paper (arXiv:2611.24738)](https://arxiv.org/abs/2611.24738)
