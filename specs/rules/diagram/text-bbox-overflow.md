---
id: miter/diagram/text-bbox-overflow
category: diagram
layer: rendered
profiles: [diagram, illustration, standalone]
severity: error
autofixable: false
status: active
standards:
  - SVG 2 Text Layout & getBBox
---

## Summary

Verify in rendered Chrome DOM that every `<text>` / `<tspan>` fits inside its host container shape (the smallest closed shape enclosing its center point with area `< 85%` of canvas area) with `<= 0.5` user-unit overflow and `>= 2` user-unit inner padding.

## Why

Real browser font metrics (including CJK fallback and bold weights) differ from static string-length estimates, causing diagram labels to overflow their enclosing node boxes.

## Implement & Fix

Inspect the label and host box coordinates with `miter inspect`, then widen the container box, wrap text into `<tspan>` lines, or adjust `font-size`. Background plates (`>= 85%` canvas area) and `<pattern>` fill rects are excluded as host candidates.

## Do NOT

- Do not estimate text width in JavaScript using fixed per-character pixel constants.
- Do not shrink diagram fonts below legible sizes instead of resizing the node box on an 8px grid.
