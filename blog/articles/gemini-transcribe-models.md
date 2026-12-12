---
status: published
title: 'Gemini Transcribe Models Split Live Calls From Eight-Hour Recordings'
slug: 'gemini-transcribe-models'
category: 'AI tools'
description: 'Google’s Gemini Transcribe Live 1 handles noisy 8kHz phone audio in real time, while Transcribe 1 batches up to eight hours with word timestamps and 1,000-term biasing.'
sources_checked: 2026-12-12
---

# Gemini Transcribe Models Split Live Calls From Eight-Hour Recordings

Speech-to-text fails in boring, expensive ways: a drug name spelled wrong, an account number captured in the wrong order, a caller's one-word answer lost in background chatter. Google announced two transcription models on December 10, 2026, split by the two shapes the problem actually comes in — live streaming, and long recordings.

**Gemini Transcribe Live 1** is built for real-time streaming: cascaded voice agents and live phone calls at 8kHz telephony quality, with stronger recognition of short, noisy spoken replies and alphanumerics. **Gemini Transcribe 1** is built for batch work: continuous audio up to eight hours long, word-level timestamps, and speaker separation for up to eight speakers on recordings under 15 minutes.

## What Google claims, and how it was measured

Google reports accuracy gains over its previous transcription models on external benchmarks, including Voice Arena (where it says Live 1 ranks first for streaming on both word error rate and entity accuracy) and Artificial Analysis, where Live 1 reaches a 2.6% streaming word error rate and Transcribe 1 achieves 2.2% on non-streaming, down from 2.6% for its predecessor. Processing is claimed to be about 30% faster than Gemini 3.5 Transcribe for large recordings. Treat these as vendor-reported benchmark results on Google's chosen comparisons — useful, and directionally checkable on the same public leaderboards, but not your phone line.

The more practical features need no benchmark:

- **Custom vocabulary biasing.** Both models accept up to 1,000 domain terms per request — medications, ticker symbols, legal citations — and, in Google's description, spell them correctly when spoken and leave them alone when they are not.
- **Language support.** Live 1 covers 88 languages and Transcribe 1 covers 93, with automatic language identification returned as tags so downstream systems can skip manual language selection.
- **Word-level timestamps** on long recordings, which is what makes synced captions and compliance review straightforward to build.

## Where they are available

Google says both models roll out from December 10, 2026: for developers via the Gemini API and Google AI Studio, for enterprises generally available in Gemini for business, and for consumers in the Gemini app and YouTube automatic captions (including Shorts), with Chrome and Google Antigravity following.

If you are choosing a transcription path, the split is the lesson: match the model to the shape of your audio. Live call handling and eight-hour meeting archives are different products wearing similar names.

### Sources and further reading

- [Google: Accurate, robust transcription for real-world audio (December 10, 2026)](https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-transcribe-1/)
