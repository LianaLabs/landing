---
status: published
title: 'Claude Mobile Cards Bring Quizzes, Translation, and Link Previews to Phones'
slug: 'claude-mobile-cards'
category: 'Everyday life'
description: 'Quiz, translation, and link cards are now generally available in the Claude iPhone and Android apps. Link cards load only a site icon and ask before opening — with one Android exception to know about.'
sources_checked: 2026-12-12
---

# Claude Mobile Cards Bring Quizzes, Translation, and Link Previews to Phones

A changelog entry small enough to miss: as of November 24, 2026, the Claude apps for iPhone and Android can answer with **quiz, translation, and link cards**, matching what claude.ai already showed on the web. The rollout is generally available on Free, Pro, Max, and Team plans in the latest app version; on Team plans, admins can turn cards off with the same setting used on the web.

These are small features with everyday uses — a vocabulary self-test during a commute, a translated menu or sign, a link preview without leaving the conversation — and one of them has a privacy detail worth understanding before you rely on it.

## Link cards load less than you might expect

Anthropic's description is precise: a link card loads **only the site's icon, not the page or its image**, and Claude writes the card's title and text itself, as on the web. Tapping a link card asks before opening the link outside the app. The exception: on Android, a site you chose to remember opens without asking.

Put together, the behavior is: preview metadata is model-written (so treat the title and summary as the model's description, not the publisher's words), the destination is confirmed by tap, and a remembered-site choice on Android removes that confirmation step for that site. If you use the remember option, treat the list of remembered sites like any other standing permission — review it when you review app permissions generally.

## Why cards matter at all

Typed answers are the default failure mode of chat interfaces: a translation you must re-read as prose, a quiz whose correct answer is given away by its position in a paragraph. Cards externalize structure the model already knows — options to tap, a translation beside its original, a link reduced to icon and title — at the cost of the model choosing the format. The changelog screenshot shows the pattern plainly: a quiz card with the wrong pick marked red and the right answer (Oxygen) in green.

None of this changes what the underlying model can do. It changes what you can do one-handed, in an elevator, with a bus arriving. For everyday use, that interface detail is most of the product.

### Sources and further reading

- [Claude changelog: Quiz, translation, and link cards on mobile (November 24, 2026)](https://claude.com/changelog/cards-come-to-iphone-and-android)
