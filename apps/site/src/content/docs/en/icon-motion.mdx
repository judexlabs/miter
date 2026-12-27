---
title: SVG Motion & Icon Packs
description: Animate any SVG with @judexlabs/miter-motion, use the 32 curated pure-SVG icons in @judexlabs/miter-lucide, and verify multi-frame motion in Chrome.
---

Miter extends beyond static SVG linting into **pure-SVG motion generation and verification** across three decoupled packages:

- **`@judexlabs/miter-motion`** — Zero-dependency, runtime-neutral (Browser, Edge, Node) engine defining the canonical `MotionRecipe` v1 schema, analytic spring-to-CSS `linear(...)` solver, geometry fingerprinter, and 10 universal presets.
- **`@judexlabs/miter-lucide`** — Standalone curated pack of 32 verified pure-SVG animated Lucide icons built from pinned `lucide-static` geometry (`MIT AND ISC`).
- **`@judexlabs/miter`** — Icon-pack-agnostic CLI & MCP server providing `miter animate`, `miter verify-motion`, and the `icon-motion` Craft Skill.

Explore all 32 icons interactively and test arbitrary SVGs in the browser on the [Animated SVG Icons](/icons) gallery.

## Animate Any SVG

```ts
import { animateSvg } from '@judexlabs/miter-motion';

const result = animateSvg(rawSvg, 'pop', { trigger: 'hover' });
console.log(result.svg);
```

Universal presets work out of the box on unannotated SVGs: `pop`, `draw`, `nudge-right`, `nudge-left`, `nudge-up`, `nudge-down`, `shake`, `stagger`, `spin`, and `pulse`.

Every compiled SVG passes `miter check --profile icon` with **0 errors and 0 warnings**:

- Declares `transform-box: fill-box` (or explicit `view-box`) on base part rules and trigger rules.
- Uses `data-state="active"` alongside `:hover` and `:focus-visible` (and optional `.miter-trigger` parent scoping).
- Stamps `pathLength="1"` and normalized `[0, 1]` `stroke-dasharray` / `stroke-dashoffset` for `draw` tracks.
- Preserves existing accessibility semantics or defaults to `aria-hidden="true" focusable="false"`.
- Mirrors every emitted trigger selector verbatim inside `@media (prefers-reduced-motion: reduce)`.

## Curated Lucide Icons

```ts
// Tree-shakeable single icon import
import { bell } from '@judexlabs/miter-lucide/bell';

// Or auto-match a raw Lucide SVG string by normalized 2-decimal geometry fingerprint
import { animateLucideSvg } from '@judexlabs/miter-lucide';

const res = animateLucideSvg(rawBellSvg, { fallbackPreset: 'pop' });
// res.match === 'curated', res.iconName === 'bell'
```

Unrecognized custom SVGs fall back cleanly to `fallbackPreset` (default `'pop'`), or return `null` when `fallbackPreset: false`. Aliases such as `trash-2` resolve transparently to canonical entries (`trash`).

## MotionRecipe v1 Contract

`MotionRecipe` v1 is a framework-agnostic JSON structure designed to compile faithfully to both pure CSS `linear(...)` springs and React spring runtimes:

- **Compositor-safe properties only:** `rotate`, `translateX`, `translateY`, `scale`, `scaleX`, `scaleY`, `skewX`, `skewY`, `opacity`, and `draw` (`[0, 1]`). Layout attributes (`d`, `width`, `height`, `x`, `y`, `cx`, `cy`, `r`, `fontSize`) are rejected at validation time.
- **Origin coordinate contract:** Normalized `{ x, y }` fractions in `[0, 1]` target `transform-box: fill-box`; canvas-space `{ x, y, space: "viewBox" }` requires explicit `transformBox: "view-box"`.
- **Structured easing:** Semantic tokens (`snappy`, `tactile`, `smooth`, `ease-out`, `ease-in-out`, `linear`), `{ type: "cubic-bezier", value }`, `{ type: "spring", visualDuration, bounce }` (`visualDuration` in seconds), or `{ type: "spring-physics", stiffness, damping, mass? }`.
- **Ambient loop discipline:** `trigger: "mount"` forbids `infinite` iterations (max `3`); `trigger: "ambient"` stamps `data-motion="ambient"` and is reserved for genuine continuous indicators like `loader-circle`.

## Multi-Frame Chrome Verification

Static XML validation cannot catch an icon that clips outside `viewBox` halfway through a rotation. Use `miter verify-motion` (or MCP `miter_verify_motion`) to pause and scrub `svg.getAnimations({ subtree: true })` across sampled timestamps:

- **`MTR-MOTION-001`** — Zero active CSS animations discovered on the SVG.
- **`MTR-MOTION-002`** — Transformed primitive bounding box overflows `viewBox` beyond tolerance at a sampled frame.
- **`MTR-MOTION-003`** — Animation produces no measurable transform, opacity, or `stroke-dashoffset` change across frames.
