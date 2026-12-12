---
status: published
title: "Zed's GPUI Gets Its Own Repository and an Apache-2.0 License"
slug: 'zed-gpui-own-repository'
category: 'Developer tools'
description: 'The Rust UI framework behind the Zed editor is now developed in its own repository under Apache 2.0, with new docs and crates.io releases. What changes for teams considering it.'
sources_checked: 2026-12-12
---

# Zed's GPUI Gets Its Own Repository and an Apache-2.0 License

Most application frameworks start inside a product and stay there, shaped by one team’s needs and released on that team’s schedule. Zed’s GPUI — the Rust UI framework that draws every pixel of the Zed editor — has now been moved out. In a December 9, 2026 post, Zed co-founder Nathan Sobo announced GPUI’s own repository under the Apache 2.0 license, a new crates.io release, and a dedicated site at gpui.rs with documentation and a showcase of apps built on it.

For teams evaluating a native Rust interface layer, the interesting question is not the license headline. It is what “its own repository” does and does not change about who steers the framework.

## Why now, in Zed’s telling

Sobo describes GPUI as built from scratch so the editor could redraw text and rectangles at game-like frame rates, organized around feeding data to GPU shaders. It lived inside the Zed repository for years. Two pressures pushed it out: a second Zed Industries app, Delta, now builds on GPUI — including a port that compiles the same Rust code to WebAssembly for the browser — and outside teams adopting GPUI kept asking for a repository of its own. Sobo also argues that coding agents have lowered Rust’s historic learning-curve cost, which he credits with more teams considering native Rust apps; that is his assessment, offered as context for the move rather than measured evidence.

## How it will be run

Zed is explicit about continuity: Zed Industries maintains GPUI’s core and keeps merge rights, because Zed and Delta depend on it daily. Contributions are welcome at any time for bug fixes, documentation, examples, and performance work with benchmarks. New core features should start as a discussion first. Libraries on top of GPUI — component kits, charts, themes — can live in their own repositories and be featured on gpui.rs.

Sobo also says Zed does not want to be the only steward forever, and that talks have begun with companies adopting GPUI about sharing responsibility. That is a stated intention, not a governance structure yet.

## What to check before building on it

- **Dependency path.** Zed and Delta now pull GPUI from the new repository, the same way your app would — so the published crates.io packaging is the real path, not an internal snapshot.
- **Agent context.** The repository ships an `AGENTS.md` and a set of skills for coding agents. If your team codes with agents, that context budget is part of the framework’s current usability.
- **Stewardship risk.** Merge rights staying with Zed is honest and, for now, stabilizing. It also means adoption today is a bet on one company’s continued maintenance, with shared stewardship still at the talking stage.

GPUI leaving the editor’s repository is a normal, healthy maturation step for a framework other teams already ship on. The Apache 2.0 license removes the legal friction. The remaining homework is the usual framework homework: pin a version, run your own benchmarks, and decide how much of your roadmap you are willing to tie to a core you do not control.

### Sources and further reading

- [Zed blog: GPUI Has Its Own Repository (December 9, 2026)](https://zed.dev/blog/gpui-own-repository)
- [GPUI repository](https://github.com/zed-industries/gpui)
- [gpui.rs](https://gpui.rs)
