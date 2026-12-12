---
status: published
title: 'Hyundai Card Found Signs of a Leak Affecting About 800,000 Merchant Owners'
slug: 'hyundai-card-merchant-leak'
category: 'Privacy and security'
description: 'Hyundai Card said on December 8, 2026 that a public merchant-inquiry page showed mass-query signs around December 6, with names, phone numbers, home addresses, emails, and encrypted account numbers of about 800,000 merchant owners suspected exposed.'
sources_checked: 2026-12-12
---

# Hyundai Card Found Signs of a Leak Affecting About 800,000 Merchant Owners

Hyundai Card announced on December 8, 2026 that it had found signs of a personal-information leak affecting roughly 800,000 merchant owners (deduplicated), after detecting mass queries against a public lookup page on its website. The company reported the incident the same day to the Financial Supervisory Service and the Personal Information Protection Commission. This summary follows Korean press reporting checked on December 12, 2026; Hyundai Card's own notice and filings remain the authoritative source for affected individuals.

## What the affected page was

The entry point was a **merchant points-rate inquiry page** (가맹점별 적립률 조회) that, by design, any visitor could use without logging in: enter a merchant name and see its address, phone number, and points rate. Hyundai Card says analysis of access records around December 6 showed large-volume queries inconsistent with normal use, and that data beyond the public listing fields appear to have been exposed through it.

Suspected exposed fields, per the company's announcement as reported: merchant-owner names, mobile and home phone numbers, home addresses, email addresses, and **encrypted account numbers** — roughly 800,000 merchant owners. Explicitly not included, Hyundai Card says: individual members' information, resident registration numbers, and card payment information. No secondary damage cases had been confirmed as of the announcement, and the company said it blocked the abnormal IPs and bypass IPs, strengthened monitoring, notified affected merchant owners individually, and will compensate financial damage under applicable law and procedures.

Context matters for cause: this is the first card-industry personal-information incident since the Lotte Card case last year, after which card companies audited external-facing services. It is also separate from a report in the same article that Hyundai Capital, another Hyundai Motor Group finance affiliate, had a personal-information leak involving 146 housing-loan recruiters in an October attack. Hyundai Motor itself appears in this week's reporting only as one of the manufacturers running emergency security inspections after the LG Energy Solution plant shutdown — no Hyundai Motor breach has been reported in the sources checked here.

## Why a public lookup page is exactly where this happens

The reported mechanism — bulk queries against a no-login inquiry endpoint returning more fields than the page intended to show — is a classic failure pattern with three preventable layers:

1. **Field leakage by query path.** A public lookup that accepts a merchant name should return only the public listing (name, address, phone, rate). If owner contact details and account numbers are reachable through the same endpoint — via manipulated parameters, as in the contemporaneous LG Energy Solution API incident — the authorization check failed at the field level, not the login level. "No login required" must never mean "no per-field authorization."
2. **No volume tripwire.** Mass querying is detectable in near-real time: per-IP and per-identity query rates, enumeration patterns across merchant names, and response-size anomalies. Blocking after the fact contains damage; alerting during it limits it.
3. **Encryption that the query path undoes.** Account numbers were reportedly encrypted, which limits raw exposure — but if the endpoint returns them decrypted to unauthenticated callers, at-rest encryption protects nothing on this path. Encrypt, and also scope: unauthenticated endpoints should not be able to retrieve the fields at all.

For merchant owners receiving the individual notice, the practical steps are the standard ones the regulators recommend after any financial-sector leak: watch for phishing impersonating Hyundai Card (verify through official channels, never links in messages), review account activity, and use the company's compensation procedure if financial damage occurs.

### Sources and further reading

- [경북도민일보: 금융권 해킹 카드업계로 확산…현대카드 가맹점주 80만명 개인정보 유출 정황 (December 8, 2026)](https://www.hidomin.com/news/articleView.html?idxno=732924)
