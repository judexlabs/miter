---
id: miter/motion/no-layout-property-animation
category: motion
layer: static
profiles: [icon, illustration, diagram]
severity: error
autofixable: false
status: active
standards:
  - CSS Animations & Compositor-Only Properties
  - Web Animations API
---

## Summary

Disallow animating SVG geometry/layout properties (`width`, `height`, `x`, `y`, `cx`, `cy`, `r`, `d`, `font-size`) via CSS animations, transitions, or SMIL `<animate*>` elements in `icon`, `illustration`, and `diagram` profiles.

## Why

Animating geometric attributes forces main-thread SVG geometry recalculation, bounding-box invalidation, and repaint on every frame instead of running on the compositor (`transform` and `opacity`).

## Implement & Fix

Replace `width`/`height`/`x`/`y`/`r` animations with `transform: translate(...)` / `scale(...)` (paired with `transform-box: fill-box`) or `opacity`. In `standalone` SVGs, pure SMIL attribute animations are tolerated when paired with a `prefers-reduced-motion` fallback.

## Do NOT

- Do not animate `d`, `width`, `height`, `x`, `y`, `cx`, `cy`, `r`, or `font-size` in web UI `icon`, `illustration`, or `diagram` SVGs.
- Do not ship SMIL `<animate>` without a `prefers-reduced-motion` fallback.
