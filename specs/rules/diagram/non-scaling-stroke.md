---
id: miter/diagram/non-scaling-stroke
category: diagram
layer: static
profiles: [diagram]
severity: warn
autofixable: true
status: active
standards:
  - SVG 2 Painting §vector-effect
---

## Summary

Recommend `vector-effect="non-scaling-stroke"` on stroked geometric elements in `diagram` SVGs.

## Why

When architecture diagrams scale down into narrow cards or mobile viewports, unscaled strokes become hairline-thin or vanish; `non-scaling-stroke` keeps connector and border weights crisp at every zoom level.

## Implement & Fix

Add `vector-effect="non-scaling-stroke"` to stroked `<path>`, `<line>`, `<polyline>`, `<polygon>`, `<rect>`, `<circle>`, and `<ellipse>` elements in `diagram` SVGs (skipping elements with `stroke="none"`). `--fix` adds `vector-effect="non-scaling-stroke"` deterministically.

## Do NOT

- Do not apply `non-scaling-stroke` blindly to `icon` or `illustration` artwork where proportional stroke scaling is intended.
- Do not modify elements whose effective stroke is `none` or width `0`.
