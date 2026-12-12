---
status: published
title: 'Cryptography Researchers Ask Anthropic and OpenAI for Narrow-Safeguard Access'
slug: 'cryptography-researchers-letter'
category: 'Privacy and security'
description: 'After Anthropic and OpenAI said their models found weaknesses in widely used cryptography, researchers signed a December 11 letter asking for safeguarded access to investigate. Both positions, stated plainly.'
sources_checked: 2026-12-12
---

# Cryptography Researchers Ask Anthropic and OpenAI for Narrow-Safeguard Access

On December 5, 2026, Anthropic and OpenAI published a joint statement with an unusual disclosure: while testing unreleased models in recent months, researchers at both companies separately found weaknesses in some of the cryptography that protects the internet. The companies said the weaknesses are in the underlying mathematics and have always existed, that the findings do not affect NIST’s post-quantum standards, and that they are not an immediate threat to the public. They reported the findings promptly to the United States government and have been working with officials on disclosure since, with the government referring to the discoveries in its December 2 announcement.

Six days later, a group of cryptography researchers responded with an open letter dated December 11, 2026, asking the companies to change course on access.

## What the companies say they are doing

In the joint statement, both companies say they have restricted access to the findings, tightened security around their most capable models, are not publishing their methods or exact discovery timelines, and are increasing safeguards around commercial and internal models to prevent them helping develop new attacks on widely used cryptography. They also say they are bringing forward migration of their own systems to post-quantum cryptography from several years out to the first half of 2027, with critical systems finishing earlier, and they support the government call to speed up that migration.

Their stated logic is defensive: test models before release because finding weaknesses early gives defenders time to act, and systems earn trust by surviving attempts to break them. That last line is also the hinge of the researchers’ reply.

## What the researchers ask for

The December 11 letter, signed by academic faculty, industry researchers, and students in a personal capacity, makes a narrower request than it may appear. The signers do not ask for unrestricted access. They ask Anthropic and OpenAI to provide the cryptography community access to state-of-the-art models **under narrow safeguards against misuse**, arguing that looking for vulnerabilities is essential both to designing secure cryptography and to protecting systems that rely on it, and that current restrictions hinder that work.

Their second argument is about asymmetry: adversaries can use other models to look for the same vulnerabilities, so restrictions that impede defenders can hand attackers an advantage. The letter notes that the research community developed both the algorithms securing the internet today and the post-quantum systems governments now recommend migrating to.

## Why this is a standards question, not a gossip item

Both sides claim the defender’s position, and both have a point that does not depend on trusting the other. The companies are holding back methods and timelines while a government-coordinated response runs. The researchers are asking that the people who design and trust-review cryptography not be the one group locked out of the tool that found the problem. How “narrow safeguards” would be defined, who qualifies, and how access would be revoked are exactly the details the letter leaves to negotiation.

Watch for whether any access program appears, and on what terms. That outcome — not the headline count of signers — will show whether frontier-model safeguards can distinguish a cryptographer probing a proof from an attacker probing a deployment.

### Sources and further reading

- [A Statement from Cryptography Researchers (December 11, 2026)](https://cryptography-letter.ai)
- [Anthropic and OpenAI joint statement on recent advances in cryptography (December 5, 2026)](https://www.anthropic.com/news/joint-statement-cryptography)
- [OpenAI and Anthropic joint statement on recent advances in cryptography (December 5, 2026)](https://openai.com/index/joint-statement-recent-advances-cryptography/)
