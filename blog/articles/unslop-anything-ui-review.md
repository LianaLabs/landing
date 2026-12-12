---
status: published
title: 'Unslop-Anything Grades AI-Looking Interfaces and Fixes Them'
slug: 'unslop-anything-ui-review'
category: 'Developer tools'
description: 'An agent skill with a 55-rule detector that finds generated-looking UI, scores it out of 24, and fixes shared components first. Its review data argues the real complaints are broken flows, not gradients.'
sources_checked: 2026-12-12
---

# Unslop-Anything Grades AI-Looking Interfaces and Fixes Them

You know the look: purple gradient hero, sparkle icons, invented stat tiles, an AI banner floating over the one button the user came for. **Unslop-anything** is an open-source (MIT) agent skill — “Your app looks AI-generated. Van Gogh noticed” — that reviews an app or website for exactly those tells, scores it, and, if you ask, treats it.

Install is one command (`npx unslop-anything`) that sets the skill up for Claude Code, Codex, Cursor, OpenCode, Gemini CLI, or Copilot, across mobile (SwiftUI, Compose, React Native, Flutter…) and web (React, Vue, Astro, plain HTML…). Then explain your app to the agent in plain words: `/unslop-anything review my app`.

## Diagnosis before surgery

The workflow is deliberately clinical. A review scores the screen out of 24 and lists findings with file-and-line citations; some findings are critical on sight (an unnamed control, a failed load shown as an empty list). A _treat_ run first writes a five-line direction for your approval, then fixes shared components before individual screens, preferring deletion, then the platform-native element, then an existing design token. Style presets (Material You, Apple HIG, monochrome, editorial) let you pick a direction while keeping your brand color.

The project's own example run on the open-source QuizHub app reports a score moving from 10 to 18 of 24 with detector findings going from 39 to 0 — and, more valuably, catching a silent failure: when the topic list failed to load, the screen showed an empty dropdown and a dead button with no message. Now it says so and offers Try again. That kind of finding is the real product; the de-gradienting is the demo.

## What the complaint data actually says

The skill's rules were informed by a study the author ran over 5,008,684 reviews of 7,786 App Store and Google Play apps (a 1,200-review random sample labelled once by Claude, roughly ±3–4 points on the big themes, no human check — the README states these limits itself). The top low-rating themes: it is broken (35%), nobody helps (about 20%), it costs too much (about 20%), interruptions mid-task, and hidden or moved controls. "Purple gradient" appeared once.

That ordering is the skill's argument in miniature: roughly a quarter of complaints are fixable by a design/front-end pass, so check broken flows first and gradients second. Its 55-rule detector reads code, not screens — a moved button or a popup in the way only shows up in the running app, which is why the skill insists on looking when the agent can open the app, and says _Not profiled_ / _not verified_ rather than guessing.

Treat it as a design reviewer with a checklist and a diff, not an oracle of taste. Your brand belongs in its chart file, so it stops arguing with your gradient.

### Sources and further reading

- [unslop-anything repository (checked December 12, 2026)](https://github.com/erkamyaman/unslop-anything)
