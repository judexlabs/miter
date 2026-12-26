---
id: miter/diagram/viewbox-clipping
category: diagram
layer: rendered
profiles: [icon, illustration, diagram, standalone]
severity: error
autofixable: false
status: active
standards:
  - SVG 2 Coordinate Systems §getBBox & getScreenCTM
---

## Summary

Verify in rendered Chrome DOM that every visible element's `getBBox()` transformed via `svgRoot.getScreenCTM().inverse().multiply(el.getScreenCTM())` fits inside the root `viewBox` within a `1` user-unit tolerance.

## Why

Transforms, strokes, and unmeasured text baselines frequently push shapes outside the `viewBox`, silently cropping labels and arrows at viewport edges.

## Implement & Fix

Run `miter inspect` to read normalized `viewBox` coordinates and either expand `viewBox` or reposition clipped elements inside bounds. Elements intentionally clipped by a `<clipPath>` or `<mask>`, or tagged `data-miter-ignore`, are exempt.

## Do NOT

- Do not guess rendered text/transform bounds using static attribute arithmetic alone.
- Do not use `data-miter-ignore` to silence genuinely cropped labels or shapes.
