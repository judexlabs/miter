---
id: miter/diagram/edge-crosses-text
category: diagram
layer: rendered
profiles: [diagram]
severity: warn
autofixable: false
status: active
standards:
  - SVG 2 Path Geometry §getPointAtLength
---

## Summary

Warn when a connector edge (`marker-start`/`marker-end`, `data-miter-role="edge"`, or `<line>`/`<polyline>`/open `<path>` of length `>= 24`) intersects a `<text>` bounding box sampled along `getPointAtLength()` without an opaque backdrop in between.

## Why

Diagram arrows crossing directly over text labels severely degrade legibility even when node boxes themselves do not collide.

## Implement & Fix

Route edges cleanly around label regions, offset edge labels perpendicular to the path, or place an opaque `<rect data-miter-role="backdrop">` between the edge and `<text>` in SVG paint order.

## Do NOT

- Do not place edge label `<text>` directly over a stroke path without a backdrop rect or offset.
- Do not disable edge diagnostics globally instead of fixing path routing.
