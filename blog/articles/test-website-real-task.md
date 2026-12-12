---
status: published
title: 'Test a Website by Completing One Real Task'
slug: 'test-website-real-task'
category: 'Browser platform'
description: 'A short, tool-agnostic checklist for verifying a website the way a visitor uses it: pick one real task, complete it end to end, and only then automate the path that broke.'
sources_checked: 2026-12-12
---

# Test a Website by Completing One Real Task

You do not need a testing framework to find out whether a website works. You need one real task, completed the way a visitor would complete it, on the device class your audience actually uses. Automated end-to-end tools such as Playwright are excellent at repeating that check — Playwright Test, for example, runs browser tests across Chromium, WebKit, and Firefox, locally or in CI — but the value comes from choosing the right task, not from the tool.

## Start with the task, not the test suite

Pick the single journey that decides whether the site is useful: submitting the contact form, finding opening hours and directions, completing a purchase with a test card, registering for an event. Write down what “done” looks like from the visitor’s side — the confirmation message, the reference number, the email that arrives — before you touch any automation.

Then complete it manually, once, slowly. Note every place you hesitated, misread a label, or reached for the back button. Those hesitations are your first test findings, and they cost nothing to collect.

## Turn the painful path into a repeatable check

If the task matters every week, that manual pass becomes a script. Playwright’s getting-started flow is representative of the genre: `npm init playwright@latest` scaffolds a project, `npx playwright test` runs the example suite headlessly across browsers, `--ui` opens a watched, steppable interface, and `npx playwright show-report` opens an HTML report of passes, failures, and attachments. The defaults — TypeScript, a `tests` folder, browsers downloaded for you — are reasonable starting points, checked against the current Playwright documentation on December 12, 2026.

Keep the assertions honest. Assert on what the visitor sees (the confirmation text, the changed page), not on implementation internals. A passing automated test proves only the paths and assertions it contains; a green suite over a task you never actually completed by hand is decoration.

## A one-page checklist anyone can reuse

- **One task, end to end.** Start where a visitor starts; finish at the confirmation, including any email or download.
- **Realistic data.** Use test values that resemble real ones — long names, apostrophes, missing optional fields — because edge cases hide there.
- **A phone-sized screen.** Shrink the window or use a small device viewport for one pass. Forms that work on desktop often fail thumbs.
- **Keyboard only, once.** Tab through the task. If focus disappears or a control cannot be reached, that is a finding, not a preference.
- **Record the failure precisely.** Screenshot, steps, and expected-versus-actual result — enough for someone else to reproduce it without you in the room.

Automate the path that broke, keep the task list short, and re-run the manual pass whenever the site changes shape. The goal is not coverage percentages. It is confidence that one real person can do one real thing on your site today.

### Sources and further reading

- [Playwright Docs: Installation and Getting Started (checked December 12, 2026)](https://playwright.dev/docs/intro)
