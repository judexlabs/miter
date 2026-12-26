---
id: miter/core/require-viewbox
category: core
layer: static
profiles: [icon, illustration, diagram, standalone]
severity: error
autofixable: true
status: active
standards:
  - SVG 2 §8.2 viewBox
  - W3C SVG Accessibility
---

## Summary

Require a valid `viewBox` attribute (`minX minY width height` with positive `width` and `height`) on the root `<svg>` element across all profiles.

## Why

Without `viewBox`, an SVG cannot scale proportionally across container sizes or viewports, causing clipped artwork or distorted aspect ratios when embedded in UI, docs, or `<img>` tags.

## Implement & Fix

Add `viewBox="0 0 <width> <height>"` to the root `<svg>` element using positive finite dimensions. When `--fix` runs and the root `<svg>` has explicit positive numeric `width` and `height` attributes, `miter` inserts `viewBox="0 0 <width> <height>"` deterministically.

## Do NOT

- Do not invent an arbitrary `viewBox` when both `width` and `height` are missing or percentage-based; inspect the artwork bounds first.
- Do not specify a `viewBox` with zero or negative width/height.
