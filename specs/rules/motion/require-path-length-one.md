---
id: miter/motion/require-path-length-one
category: motion
layer: static
profiles: [icon, illustration, diagram, standalone]
severity: warn
autofixable: false
status: active
standards:
  - SVG 2 Paths §pathLength
---

## Summary

Recommend `pathLength="1"` on paths using stroke draw-on/reveal animations (`stroke-dashoffset` converging to `0` or expanding from `0`), while skipping repeating dashed-line (marching-ants) animations.

## Why

Draw-on animations that hardcode pixel path lengths (e.g. `stroke-dasharray: 47.12`) break silently whenever path geometry is edited. Setting `pathLength="1"` normalizes `stroke-dasharray` and `stroke-dashoffset` to `[0, 1]`. Repeating multi-segment marching-ants animations rely on explicit user-unit dash rhythm and must not be flagged.

## Implement & Fix

For draw-on/reveal stroke animations, add `pathLength="1"` to the `<path>` (or shape) and normalize `stroke-dasharray: 1` with `stroke-dashoffset: 1` → `0`. Keep marching-ants dashed scroll animations in user units with repeating multi-segment `stroke-dasharray` values.

## Do NOT

- Do not autofix `pathLength="1"` blindly onto existing animations—rewriting user-unit `stroke-dasharray` / `stroke-dashoffset` depends on true path length and author intent.
- Do not flag repeating dashed marching-ants loops as missing `pathLength="1"`.
