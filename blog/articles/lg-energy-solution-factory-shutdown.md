---
status: published
title: 'LG Energy Solution Shut Down 15 Battery Plants After a Cyberattack'
slug: 'lg-energy-solution-factory-shutdown'
category: 'Privacy and security'
description: 'On December 6, 2026 LG Energy Solution confirmed an external cyberattack and preemptively shut its networks, halting all 15 global production sites. Timeline, the separate November employee-data leak, and what remains unconfirmed.'
sources_checked: 2026-12-12
---

# LG Energy Solution Shut Down 15 Battery Plants After a Cyberattack

On the morning of December 6, 2026, LG Energy Solution confirmed an external cyberattack and, within about two hours, shut down its network systems to stop the damage spreading. The shutdown stopped production at all 15 of its global battery plants — including Ochang in Korea and joint-venture plants with GM, Honda, and Hyundai — the widest manufacturing halt of its kind reported in Korea to date. This article summarizes what Korean news reports and company disclosures had established by December 12, 2026. The cause is still under investigation; specifics below are attributed, not concluded.

## Timeline

- **Nov 27, 2026.** A separate incident: unauthorized external access to the customer account management system (VARS), in which an attacker tampered with API call information. Leaked employee data per the company: names, departments, company email addresses, and internal phone extensions. Resident registration numbers, financial information, and customer information were not included, the company said. Employees were notified Dec 3 and told to change passwords.
- **Dec 6, ~04:30.** External cyberattack detected (industry sources cited by Digital Times put initial detection in the early morning; the company shut systems down roughly two to two-and-a-half hours later).
- **Dec 7, morning.** Public disclosure: production halted at all global sites including Ochang Plants 1 and 2, to prevent further spread. The company said the attack was reported to the Korea Internet & Security Agency (KISA). By 15:00 that day, 7 of 15 sites had passed checks and restarted, starting with US plants.
- **Dec 8, 08:00.** 13 sites back (all except China and Indonesia). A government field inspection (Ministry of Trade, Industry and Energy with KISA) focused on the Ochang data servers, checking both the intrusion path and whether national-core battery technology had leaked abroad.
- **Dec 9.** The last site, Nanjing Plant 2 in China, resumed — ending a shutdown Korean press put at about 87 hours. Police cyber-terror investigators had opened a pre-investigation on Dec 7.

## What is confirmed, suspected, and unknown

**Confirmed by the company:** the attack was detected, networks were preemptively cut, production stopped globally, and restarts proceeded plant by plant after safety checks. The company says its own investigation found the intruding malware was blocked before activation, and multiple reports relay the company's position that direct damage to production systems and theft of core technology has not been confirmed and looks unlikely so far.

**Suspected:** ransomware. Digital Times reports the incident was filed with KISA as a suspected ransomware cyberattack; the specific intrusion path, attacker, and whether data was encrypted or exfiltrated are explicitly **not confirmed** in any source checked here.

**Related but distinct:** on the same days, LG CNS reported suspected intrusion signs in Cloud PC (VDI) environments it operates for some LG affiliates, shut those systems down, and suspended affiliate employees' Cloud PC access. LG Electronics switched staff to local PCs; LG Display found intrusion signs with no confirmed damage; LG Innotek ran emergency checks — with no factory disruption at those three. On December 11, the Ministry of Science and ICT formed a public-private joint investigation team for the LG CNS, LG Energy Solution, and LG Electronics incidents, saying it views the three as possibly related (Maeil Business News, December 12). Whether the November employee-data leak, the December plant attack, and the Cloud PC signs share an actor or path is exactly what investigators have not yet said.

Damage figures in circulation are estimates, not company numbers: securities analysts cited by Maeil estimate daily sales for all facilities at about 104.8 billion won on Q3 figures (three days ≈ 314 billion won before adjusting for early restarts), while the company's disclosure put the halted fields' annual revenue at 7.6616 trillion won, 32.4% of 2025 consolidated sales — a scope figure, DailySecu warns, not a loss figure. Inventory reportedly cushioned customer deliveries.

## Prevention points the incident actually teaches

Experts quoted across the reports converge on the same list, which is a useful checklist for any manufacturer:

1. **Segment by production line, not just by site.** Identical operating systems and shared networks across domestic and overseas plants widen the attack surface; a compromise should be containable to one line, not fifteen plants. (Prof. Hwang Seok-jin, Dongguk University, quoted by Digital Times and Maeil.)
2. **Keep plants able to run isolated.** Independent operation capability, a backup/recovery system per line, and tested restart procedures are what turned an 87-hour global halt into a staged 7 → 13 → 15 recovery.
3. **Treat identity as the perimeter.** The November leak was an API-tampering access to an internal system, and the Cloud PC incident was a VDI management-server concern. Per-employee data (names, departments, extensions) is enough to target phishing and account theft — audit API authorization and central-auth dependencies, and rotate credentials after any suspected intrusion.
4. **Detect anomalies automatically.** Human real-time response has limits; AI-assisted anomaly detection is the recommendation repeated by the interviewed experts.
5. **Staff security like it is production.** KISA disclosure figures cited by Maeil put dedicated security staff at 4.7% of IT headcount for Samsung Electronics, 5.3% for LG Energy Solution, 6.4% for Hyundai Motor, 8.8% for SK hynix, and 16.8% for LG Electronics. Whatever the right ratio is, it is a board-level budget question, not a leftover line item.

The open questions — intrusion path, ransomware confirmation, data exfiltration, and any link between the November and December incidents — are what the joint investigation now has to answer. Until it does, "preemptive shutdown contained it" is the confirmed story, and everything stronger is still a hypothesis.

### Sources and further reading

- [Digital Times: 해킹에 멈춘 LG엔솔… 韓제조업 ‘보안쇼크’ (December 7, 2026)](https://www.dt.co.kr/article/12099383?ref=naver)
- [Maeil Business News: LG엔솔 이틀만에 재가동했지만 … 산업계 도미노 해킹 (December 8, 2026)](https://www.mk.co.kr/article/12229050)
- [DailySecu: LG에너지솔루션, 9일 만에 또 해킹 (December 7, 2026)](https://www.dailysecu.com/news/articleView.html?idxno=210018)
- [Maeil Business News: 해커만 좋은 일 시켰다…전세계 AI해킹 (December 12, 2026)](https://www.mk.co.kr/article/12232446)
