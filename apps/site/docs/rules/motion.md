---
title: Motion Rules (5)
description: Detailed reference for all 5 static Miter motion rules covering compositor-only properties, infinite loops, pathLength normalization, reduced motion, and transform-box.
---

All 5 motion rules analyze CSS stylesheets, inline styles, and SMIL `<animate*>` elements statically with `css-tree` and `domhandler`.

### `miter/motion/no-layout-property-animation`

<DocsBadge text="static" variant="note" /> <DocsBadge text="error" variant="danger" /> Profiles: `icon`, `illustration`, `diagram`

Disallow animating SVG geometry/layout properties (`width`, `height`, `x`, `y`, `cx`, `cy`, `r`, `d`, `font-size`) via CSS animations, transitions, or SMIL `<animate*>` elements in `icon`, `illustration`, and `diagram` profiles.

- **Why:** Animating geometric attributes forces main-thread SVG geometry recalculation, bounding-box invalidation, and repaint on every frame instead of running on the compositor (`transform` and `opacity`).
- **Implement & Fix:** Replace `width`/`height`/`x`/`y`/`r` animations with `transform: translate(...)` / `scale(...)` (paired with `transform-box: fill-box`) or `opacity`. In `standalone` SVGs, pure SMIL attribute animations are tolerated when paired with a `prefers-reduced-motion` fallback.
- **Do NOT:**
  - Do not animate `d`, `width`, `height`, `x`, `y`, `cx`, `cy`, `r`, or `font-size` in web UI `icon`, `illustration`, or `diagram` SVGs.
  - Do not ship SMIL `<animate>` without a `prefers-reduced-motion` fallback.
- **Standards:** CSS Animations & Compositor-Only Properties · Web Animations API

### `miter/motion/no-unbounded-infinite-loop`

<DocsBadge text="static" variant="note" /> <DocsBadge text="warn" variant="caution" /> Profiles: `icon`

Warn when an `icon` SVG runs an unconditional `infinite` CSS or SMIL animation without interaction scoping (`:hover`, `:focus`, `:focus-visible`, `[data-state]`, `[aria-*]`) or an explicit `data-motion="ambient"` opt-in.

- **Why:** Always-on infinite motion across UI icons distracts users, violates WCAG 2.2 SC 2.2.2 guidelines for non-essential continuous movement, and increases idle power draw.
- **Implement & Fix:** Scope icon animations to user interaction states (`.icon-btn:hover .part`, `[data-state="active"] .part`), use finite iteration counts (`1`–`3`), or explicitly opt in genuinely intentional ambient indicators with `data-motion="ambient"`.
- **Do NOT:**
  - Do not attach unconditional `animation: ... infinite` loops to static UI toolbar or navigation icons.
  - Do not add `data-motion="ambient"` as a blanket bypass on decorative UI icons.
- **Standards:** WCAG 2.2 SC 2.2.2 Pause, Stop, Hide

### `miter/motion/require-path-length-one`

<DocsBadge text="static" variant="note" /> <DocsBadge text="warn" variant="caution" /> Profiles: `icon`, `illustration`, `diagram`, `standalone`

Recommend `pathLength="1"` on paths using stroke draw-on/reveal animations (`stroke-dashoffset` converging to `0` or expanding from `0`), while skipping repeating dashed-line (marching-ants) animations.

- **Why:** Draw-on animations that hardcode pixel path lengths (e.g. `stroke-dasharray: 47.12`) break silently whenever path geometry is edited. Setting `pathLength="1"` normalizes `stroke-dasharray` and `stroke-dashoffset` to `[0, 1]`. Repeating multi-segment marching-ants animations rely on explicit user-unit dash rhythm and must not be flagged.
- **Implement & Fix:** For draw-on/reveal stroke animations, add `pathLength="1"` to the `<path>` (or shape) and normalize `stroke-dasharray: 1` with `stroke-dashoffset: 1` to `0`. Keep marching-ants dashed scroll animations in user units with repeating multi-segment `stroke-dasharray` values.
- **Do NOT:**
  - Do not autofix `pathLength="1"` blindly onto existing animations—rewriting user-unit `stroke-dasharray` / `stroke-dashoffset` depends on true path length and author intent.
  - Do not flag repeating dashed marching-ants loops as missing `pathLength="1"`.
- **Standards:** SVG 2 Paths §pathLength

### `miter/motion/require-reduced-motion`

<DocsBadge text="static" variant="note" /> <DocsBadge text="error" variant="danger" /> <DocsBadge text="autofixable" variant="tip" /> Profiles: `icon`, `illustration`, `diagram`, `standalone`

Require `@media (prefers-reduced-motion: reduce)` coverage whenever an SVG contains CSS animations/transitions or SMIL `<animate*>` elements.

- **Why:** Motion-sensitive users rely on OS reduced-motion preferences to suppress continuous, parallax, or large-displacement SVG animations without losing access to the underlying graphic.
- **Implement & Fix:** Add a `@media (prefers-reduced-motion: reduce)` rule targeting the animated selectors (`animation: none; transition: none;`). `--fix` is CSS-animation-only: it stamps `data-miter-scope="m-<6hex>"` on the root `<svg>` and injects a scoped reduced-motion rule using `[data-miter-scope="m-<6hex>"] ...` (never bare `* { ... }`). For SMIL `<animate*>` elements, `--fix` does not modify the SVG; instead group pure decorative motion elements under `.motion-only` and hide only `.motion-only` under `@media (prefers-reduced-motion: reduce)`.
- **Do NOT:**
  - Do not inject bare global `* { animation: none !important; }` CSS that leaks into host web pages.
  - Do not hide the entire SMIL host shape (`display: none`) when it also conveys essential static geometry.
- **Standards:** Media Queries Level 5 §prefers-reduced-motion · WCAG 2.2 SC 2.3.3 Animation from Interactions

### `miter/motion/require-transform-box`

<DocsBadge text="static" variant="note" /> <DocsBadge text="error" variant="danger" /> <DocsBadge text="autofixable" variant="tip" /> Profiles: `icon`, `illustration`, `diagram`, `standalone`

Require `transform-box: fill-box` (or explicit `transform-box: view-box`) whenever a CSS animation or transition targets `transform` on an SVG element.

- **Why:** By default, SVG elements resolve `transform-origin` relative to the entire SVG `viewBox` (`view-box`), not the element's own bounding box. Rotating or scaling an icon part around `center` without `transform-box: fill-box` causes the element to orbit across the whole canvas.
- **Implement & Fix:** Add `transform-box: fill-box;` alongside `transform-origin` on animated SVG elements (or declare `transform-box: view-box;` explicitly when canvas-relative rotation is intentional). `--fix` inserts `transform-box: fill-box` only when the target CSS rule block is uniquely determined.
- **Do NOT:**
  - Do not omit `transform-box` when animating `rotate()`, `scale()`, or `skew()` with percentage `transform-origin` values.
  - Do not override an explicit `transform-box: view-box` declaration.
- **Standards:** CSS Transforms Module Level 1 §transform-box
