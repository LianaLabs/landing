---
status: published
title: "Meta's Universal Brain Model Reads Five Brain-Recording Types With One Model"
slug: 'universal-brain-model'
category: 'AI infrastructure'
description: 'Meta’s Universal Brain Model pretrains one foundation model across EEG, MEG, intracranial EEG, fMRI, and fNIRS recordings. What the release contains, and the licensing split to check first.'
sources_checked: 2026-12-12
---

# Meta's Universal Brain Model Reads Five Brain-Recording Types With One Model

Brain-computer interface research usually starts over for every recording device: electroencephalography (EEG) models do not speak magnetoencephalography (MEG), and functional MRI plays by different rules again. Meta's Universal Brain Model, released through its facebookresearch GitHub organization, takes the foundation-model approach to that fragmentation — one model, pretrained across five recording types: EEG, MEG, intracranial EEG (iEEG), fMRI, and fNIRS.

## How it is put together

Per the repository README (checked December 12, 2026), recordings from each device family are cut into tokens that a single model reads, through a device-specific input layer per modality. Pretraining used 113,000 hours of recordings, reconstructing masked brain signals and predicting the stimuli that produced them — text, speech, images, and video. Released sizes run from universal-brain-xtiny (1.6M parameters, 46M including input projection) through small (21M/66M) to base (85M/130M), with a 308M large model listed as coming soon. The README is careful that the released v0.1 checkpoints were trained on a subset of the pretraining studies.

The headline result is NeuralBench ranking: 74 tasks across 60 models, with the README claiming the Universal Brain Model ranks first on every device. That is the project's own benchmark claim, published with the paper and evaluation code; the released checkpoints, tutorials, and NeuralBench harness make it checkable rather than merely assertable, which is the right shape for a claim like this.

## Licensing: code and weights differ

Check this before downloading anything. The code is MIT licensed, but the weights are under **CC BY-NC 4.0** — non-commercial use. Academic and exploratory use fits that license comfortably; a product built on the weights does not, without separate permission.

Access is otherwise deliberately low-friction: `pip install universal-brain` on Python 3.12+, weights download from the Hugging Face Hub on first use with no login, and the tutorials run a tied model on CPU in a few minutes — decoding which of four stimuli a one-second MEG or EEG window contained, grip force from ECoG, age group from 30 seconds of fNIRS, and similar tasks with public datasets.

## Why it matters beyond one model

The interesting claim is not a leaderboard row. It is that brain recordings from five very different sensors carry enough shared structure for one pretrained model to transfer across them — and that scaling data and parameters improves results within that shared model. If that holds up under independent evaluation, the practical effect is a lower entry cost for brain-signal research: a small lab can start from a pretrained encoder instead of collecting and pretraining on its own recordings.

Read the paper and run a tutorial before citing the benchmark numbers; the repository gives you both.

### Sources and further reading

- [Meta AI Research: Universal Brain Model repository (checked December 12, 2026)](https://github.com/facebookresearch/universal-brain)
- [Universal Brain Model weights on Hugging Face (CC BY-NC 4.0)](https://huggingface.co/facebook/universal-brain-base)
