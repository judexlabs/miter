---
id: miter/core/coordinate-precision
category: core
layer: static
profiles: [icon, illustration, diagram, standalone]
severity: warn
autofixable: true
status: active
standards:
  - SVG 2 Paths & Coordinates
---

## Summary

Limit decimal precision on geometric attributes and `<path d="...">` coordinates to at most 2 decimal places by default (configurable via `decimals`).

## Why

Design-tool exports frequently emit 5–8 decimal digits (`12.345678`) that bloat payload size, introduce sub-pixel noise in diffs, and slow down parsing without improving visual fidelity.

## Implement & Fix

Round coordinates in `viewBox`, `x`, `y`, `x1`, `y1`, `x2`, `y2`, `cx`, `cy`, `r`, `rx`, `ry`, `width`, `height`, `points`, and `<path d="...">` commands to `<= 2` decimal places (stripping trailing zeros). `--fix` uses `svg-pathdata` for lossless numeric truncation without altering path topology or `data-part` attributes.

## Do NOT

- Do not merge separate `<path>` elements or strip `data-part` / `data-layer` attributes to reduce file size.
- Do not round `opacity`, `stroke-opacity`, `fill-opacity`, `offset`, `stdDeviation`, or `transform` matrix coefficients aggressively where sub-0.01 precision matters.
