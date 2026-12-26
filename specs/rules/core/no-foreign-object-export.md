---
id: miter/core/no-foreign-object-export
category: core
layer: static
profiles: [icon, illustration]
severity: warn
autofixable: false
status: active
standards:
  - SVG 2 Embedded Content §foreignObject
---

## Summary

Warn when `<foreignObject>` is used inside `icon` or `illustration` SVGs.

## Why

`<foreignObject>` embeds HTML layout engines inside SVG, producing inconsistent font metrics, clipping, and broken vector exports across browsers, design tools, and `<img>` contexts.

## Implement & Fix

Replace `<foreignObject>` HTML fragments in icons and illustrations with native SVG `<text>`, `<tspan>`, `<rect>`, and `<path>` elements, or move rich HTML UI outside the `<svg>` into surrounding DOM markup.

## Do NOT

- Do not rely on `<foreignObject>` for icon labels, badges, or portable vector illustrations.
- Do not assume `<foreignObject>` content will appear in `<img>` tags or exported PNG/SVG workflows.
