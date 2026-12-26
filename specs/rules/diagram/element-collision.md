---
id: miter/diagram/element-collision
category: diagram
layer: rendered
profiles: [diagram]
severity: error
autofixable: false
status: active
standards:
  - SVG 2 Geometry & Bounding Boxes
---

## Summary

Detect unintended rendered overlap (`> 2 x 2` user units) between non-nested sibling closed nodes (`>= 24 x 16` user units) or independent `<text>` labels in `diagram` SVGs.

## Why

When generated diagrams miscalculate cumulative widths or spacing, sibling boxes and labels collide visually and become unreadable.

## Implement & Fix

Run `miter inspect` to get exact rendered bounding boxes and separate colliding nodes with explicit spacing (multiples of 8px). Ancestor-descendant containment, canvas backgrounds (`>= 85%` canvas area), thin dividers (`min(w, h) <= 4`), and elements with `data-miter-role="bg"` or `data-miter-role="decor"` are automatically excluded.

## Do NOT

- Do not use `data-miter-role="bg"` or `data-miter-role="decor"` on foreground diagram nodes to suppress real overlaps.
- Do not blindly shift nodes automatically in `--fix`; adjust layout coordinates intentionally.
