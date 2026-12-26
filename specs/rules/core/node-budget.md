---
id: miter/core/node-budget
category: core
layer: static
profiles: [icon, illustration, diagram, standalone]
severity: warn
autofixable: false
status: active
standards:
  - Web Performance Core Web Vitals (DOM Size)
---

## Summary

Enforce a per-profile limit on basic geometric primitive elements (`path`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`): `icon <= 16`, `illustration <= 300`, `diagram <= 500`, and `standalone <= 500`.

## Why

Excessive SVG DOM nodes bloat HTML/bundle size, increase style/layout recalculation cost, and usually indicate unsimplified raster-to-vector traces or uncollapsed micro-fragments.

## Implement & Fix

Simplify overly dense curves, remove invisible zero-opacity scaffolding, or merge static non-animated decorative fragments in the source authoring tool. Adjust `rules["miter/core/node-budget"].maxNodes` in `miter.json` only for legitimately complex diagrams or illustrations.

## Do NOT

- Do not blindly merge distinct `data-part` or `data-layer` semantic groups just to lower node count.
- Do not strip `text` or structural `<g>` semantics while trimming primitives.
