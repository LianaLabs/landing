---
status: published
title: 'Soghoian: The Internet Needs New Locks, and NSA Should Not Pick Them'
slug: 'internet-new-locks-soghoian'
category: 'Privacy and security'
description: 'Christopher Soghoian argues that after AI-found weaknesses in deployed cryptography, migration should pick the strongest openly vetted options — his “crumple zone” — rather than follow NSA’s approved list.'
sources_checked: 2026-12-12
---

# Soghoian: The Internet Needs New Locks, and NSA Should Not Pick Them

When OpenAI and Anthropic disclosed AI-found weaknesses in widely used cryptography (see our earlier post on the researchers' letter), the practical question became which replacement algorithms to migrate to. In a December 9, 2026 essay, security researcher Christopher Soghoian argues the answer should not be delegated to the NSA's approved list — and that the whole episode is a lesson in how much safety margin encryption actually needs.

This is an opinion essay by a named author, linked here for its argument; its historical claims are his, with sources he links.

## The crumple-zone argument

Encryption choices embed a margin: how much harder breaking the system is than the best known attack. That margin worked when breakthroughs arrived once a decade. If AI-assisted cryptanalysis makes breakthroughs arrive yearly, Soghoian argues, the margin must grow deliberately — the way cars have crumple zones that absorb a crash so passengers survive. Replacing the economy's cryptography is slow and expensive, so buying the biggest margin now is cheaper than repeated emergency migrations.

Applied to the current transition, his examples: for key establishment, NSA recommends ML-KEM (fast, compact, patterned math), while FrodoKEM — developed mainly at Microsoft Research with academic collaborators, recommended for long-lived secrets by Germany's and France's agencies — avoids the pattern at roughly 14× the key size. For signatures, NSA's list includes ML-DSA but not hash-based SLH-DSA, and allows older hash schemes (LMS, XMSS) whose signer counters create forgery risk if reused. His point is not that NSA is always wrong; it is that "approved" and "strongest available" are different criteria.

## Why he distrusts the list itself

Two historical threads carry the essay. First, signaling by omission: NSA's December 2 advisory (immediate post-quantum transition) names only what remains safe; cryptographers widely read the ≥384-bit elliptic-curve floor as implying 256-bit curves are weakened, Mozilla says it understands a substantial advance against at least one widely deployed public-key system, and Google announced Chrome will stop trusting certificates on the common 256-bit curve on March 15, 2027. Soghoian traces the pattern to 2015, when NSA quietly raised minimums and told companies not to spend on 256-bit adoption — a warning almost nobody acted on for a decade.

Second, sabotage: the Dual_EC_DRBG standard, approved by NIST in 2006, which leaked NSA memos later indicated was engineered with a weakness; RSA's $10M deal to make it a library default; Juniper's unexplained value swap; and, in his telling, no public accounting since. An agency with that record, he argues, should not be the sole guide in a panic — especially as research access itself is being restricted, pushing cryptographers toward open-weight models and non-US platforms.

## The takeaway for builders

Whatever one thinks of the NSA critique, the engineering advice stands on its own: when you must migrate cryptography, prefer the conservative, openly vetted option with the larger margin where the cost is tolerable (long-lived secrets, software signing, stored data), and treat approved-list minimums as floors, not targets. Migrations are the expensive part; margins are the cheap part — buy them while you are paying for the migration anyway.

### Sources and further reading

- [Christopher Soghoian: The Internet Needs New Locks. Don’t Let NSA Pick Them. (December 9, 2026)](https://soghoian.net/blog/internet-needs-new-locks/)
- [Cryptography researchers' letter (December 11, 2026)](https://cryptography-letter.ai)
