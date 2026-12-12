---
status: published
title: 'CLI-Anything Turns Human Software Into Agent-Usable Commands'
slug: 'cli-anything-agent-native'
category: 'Developer tools'
description: 'CLI-Anything generates structured command-line harnesses for existing software so coding agents can drive GIMP, Blender, or whole repositories through JSON output instead of clicks.'
sources_checked: 2026-12-12
---

# CLI-Anything Turns Human Software Into Agent-Usable Commands

Agents are good at terminals and bad at graphical interfaces. CLI-Anything starts from that asymmetry: take real software — a desktop app, a repository, an internal tool — and generate a command-line harness around it, so an agent can drive it with structured commands and JSON output instead of simulated clicks. The project is Apache-2.0 and distributes both a hub of ready-made CLIs and a generator that builds new ones.

## Two ways in

**Use the hub.** `pip install cli-anything-hub`, then `cli-hub install <name>` and `cli-hub launch <name>`. The README's examples install the GIMP harness and drive it from the shell, e.g. creating a project and adding layers with `--json` output. The registry spans creative tools (Blender, GIMP, Inkscape, OBS), dev tools, data tools, and games — including Godot, which has to be controlled headlessly anyway.

**Generate your own.** The plugin/skill for your coding agent runs a seven-phase pipeline — analyze the source and map GUI actions to APIs, design command groups around a state model, implement a Click CLI with REPL, JSON output, and undo/redo, plan and write tests, document, and package it for `PATH`. A refine command then does gap analysis between the software's full capabilities and the generated CLI's coverage, incrementally.

Agents can also discover the hub themselves: a meta-skill installable via `npx skills add` teaches SKILL-compatible agents to search the registry, install the right harness, and read its `SKILL.md` for task-specific usage.

## The honest constraints

- **The upstream app is still required.** The README says it plainly: if a CLI wraps GIMP, Blender, or LibreOffice, install that application too. The harness is a control surface, not a replacement.
- **Coverage is earned per harness.** Generated CLIs vary; the project leans on test suites per harness (its badges cite pytest results) and E2E evidence for real-application wrappers. Check the specific harness's tests before trusting it with real files.
- **State and undo are features, not defaults.** The generated design includes an explicit state model and undo/redo — exactly the properties a GUI user gets from the interface and an agent loses without them.

The broader bet is worth stating plainly: command lines with `--help` documentation and JSON output are the interface both humans scripting and agents already speak. CLI-Anything is an attempt to retrofit that interface onto software that was designed for mouse users — one harness at a time.

### Sources and further reading

- [HKUDS: CLI-Anything repository (checked December 12, 2026)](https://github.com/HKUDS/CLI-Anything)
- [CLI-Hub](https://clianything.cc/)
