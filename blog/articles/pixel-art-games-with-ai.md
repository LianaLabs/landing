---
status: published
title: 'Real Pixel Art Games Need Rules, Not Just a Prompt'
slug: 'pixel-art-games-with-ai'
category: 'AI tools'
description: 'Mopan’s December 2026 guide argues AI pixel games look sloppy because nobody gives the model the craft rules: one grid, whole-number scaling, one palette, one light, and numbers in the brief.'
sources_checked: 2026-12-12
---

# Real Pixel Art Games Need Rules, Not Just a Prompt

Ask an image model for pixel art and you usually get a large, soft picture _imitating_ chunky pixels: uneven pixel sizes, thousands of near-duplicate colors, edges that blur. Ask a coding agent to scale it and it stretches by 2.37×, tweens sprites smoothly, and draws the score in a system font — each habit quietly inventing pixels outside the game's grid. Mopan's December 11, 2026 guide argues the fix is not a better prompt adjective. It is giving the agent the rules of the craft, as numbers.

## The eight rules, compressed

1. **One grid.** Choose the canvas first (640×360 is the guide's fine default; 320×180 for the chunky handheld feel), size tiles and characters to it, and put text on the same grid with a pixel font. Mixing resolutions on one screen is called _mixels_ — the guide quotes Celeste artist Pedro Medeiros: styles must be quarantined, never leaking into each other.
2. **Whole-number scaling.** Enlarge by 2×/3×/4× with nearest-neighbor so every art pixel stays a crisp square; move the camera in screen pixels to avoid shimmer.
3. **One palette.** A fixed set of 16–64 colors, with hue-shifting ramps (darks lean purple, lights lean yellow) rather than one color darkened. Value — lightness — is what players read first: check your scene in grayscale.
4. **One light.** Flat patches of color from a single direction (usually top-left), clean clusters instead of lone pixels, lamps as two or three flat rings — never a semi-transparent yellow circle.
5. **Depth from layers.** Sky, distant hills, play layer, foreground: farther layers paler and slower (parallax), the play layer clearest, the interface fixed.
6. **Motion in whole pixels.** Frame-by-frame animation (6–8 frames for a run), key poses held longer, no rotating or stretching sprites in code, particles stepping through palette colors instead of fading.
7. **Generated art gets snapped to the grid.** Measure the image's real pixel size, take the most common color per cell (never the average), reduce to the palette, and make transparency hard — fully opaque or fully clear.
8. **Rules as numbers.** The brief the guide recommends is a checklist of sizes, color counts, light direction, and avoid-list (CRT scanlines, synthwave sunsets, neon rain). Then have the agent verify a screenshot against those numbers.

## Why this matters beyond games

The guide's own caveat is the honest part: following the rules does not guarantee a beautiful game — composition and taste still decide that — but breaking them guarantees slop. And the transferable lesson for any AI-assisted craft is the same one good briefs teach everywhere: constraints stated as checkable numbers beat adjectives every time, because the agent can be asked to measure its output against them.

The guide is written by Mopan and promotes its own Pixel Art Game Skill; treat the examples (including the code-drawn _Emberwick_ demo it cites) as illustrations of the rules, and keep the rules — they stand without the product.

### Sources and further reading

- [Mopan: How to Make Real Pixel Art Games with AI (December 11, 2026)](https://mopan.ai/blog/how-to-make-real-pixel-art-games-with-ai)
