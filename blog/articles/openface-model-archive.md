---
status: published
title: 'OpenFace Wants to Archive Open Models Before They Disappear'
slug: 'openface-model-archive'
category: 'AI infrastructure'
description: 'OpenFace preserves public models and datasets across BitTorrent swarms, web seeds, and Hugging Face-compatible mirrors, with SHA-256 verification. What the archive promises, and what it cannot.'
sources_checked: 2026-12-12
---

# OpenFace Wants to Archive Open Models Before They Disappear

Public model hubs are convenient until they are not. A model card is renamed, a repository is removed, a dataset license changes, and a link that worked in a paper or a tutorial going dead is usually discovered at the worst moment — during reproduction, months later. OpenFace is a volunteer project that tries to make open weights harder to lose: a distributed archive that copies public models and datasets across BitTorrent v2 swarms, HTTP web seeds, and mirrors compatible with the `HF_ENDPOINT` environment variable that tools already understand.

The pitch, in the project’s words, is “the permanent archive for open-source AI,” MIT-licensed, non-commercial, with zero central storage of the model files themselves.

## How preservation is supposed to work

Three roles support the archive, according to the OpenFace site checked on December 12, 2026:

- **Pull and verify.** A CLI fetches weights from multiple sources and verifies them against SHA-256 hashes, so a copy can be checked rather than trusted.
- **Seed.** Volunteers pledge disk — or seed weights already in a local Hugging Face cache — prioritizing endangered archives with the fewest copies. Volunteer nodes monitor replication and automatically seed the most endangered items within their disk cap.
- **Mirror.** Anyone can run an independent mirror of the catalog metadata and torrent index; the project lists mirrors on multiple continents and a Tor endpoint.

Archival itself is done by “witness” workers that stream-hash files, verify upstream SHA-256s, sign results, and publish the canonical torrent. The site also carries a takedown link — a reminder that permanence and rights-holder requests can conflict, and that the project claims a process for that tension rather than ignoring it.

## What to be skeptical about

Preservation claims are easy to make and slow to prove. A few things checked here are descriptions of the system, not independent audits of it: this article did not verify swarm health, copy counts, or hash chains, and the live catalog numbers on the site load dynamically rather than appearing in a static snapshot. “Permanent” also depends on the unglamorous variable every volunteer system depends on: other people continuing to seed. An archive with three copies is a promise; an archive with three hundred is infrastructure.

There are also limits no archive fixes. A preserved model file does not preserve the discussion around it, the original license context, or the code that used it. And availability cuts both ways — the same permanence that rescues a deleted research artifact also preserves things their authors would rather retract, which is why the takedown path matters.

## Why it is worth having anyway

Even with those caveats, a hash-verified, multi-source copy of a public model is strictly more useful than a single URL. If your work depends on a specific open checkpoint — a reproduction, a benchmark, a deployed quant — the practical move is the same one OpenFace is built around: keep your own verified copy, with its hash recorded, instead of trusting that a hub will still serve it next year.

### Sources and further reading

- [OpenFace: The permanent archive for open-source AI (checked December 12, 2026)](https://openface.co/)
- [OpenFace on GitHub (MIT)](https://github.com/openface-ai/openface)
