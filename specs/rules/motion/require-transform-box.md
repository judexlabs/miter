---
id: miter/motion/require-transform-box
category: motion
layer: static
profiles: [icon, illustration, diagram, standalone]
severity: error
autofixable: true
status: active
standards:
  - CSS Transforms Module Level 1 §transform-box
---

## Summary

Require `transform-box: fill-box` (or explicit `transform-box: view-box`) whenever a CSS animation or transition targets `transform` on an SVG element.

## Why

By default, SVG elements resolve `transform-origin` relative to the entire SVG `viewBox` (`view-box`), not the element's own bounding box. Rotating or scaling an icon part around `center` without `transform-box: fill-box` causes the element to orbit across the whole canvas.

## Implement & Fix

Add `transform-box: fill-box;` alongside `transform-origin` on animated SVG elements (or declare `transform-box: view-box;` explicitly when canvas-relative rotation is intentional). `--fix` inserts `transform-box: fill-box` only when the target CSS rule block is uniquely determined.

## Do NOT

- Do not omit `transform-box` when animating `rotate()`, `scale()`, or `skew()` with percentage `transform-origin` values.
- Do not override an explicit `transform-box: view-box` declaration.
