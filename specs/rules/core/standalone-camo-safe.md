---
id: miter/core/standalone-camo-safe
category: core
layer: static
profiles: [standalone]
severity: error
autofixable: false
status: active
standards:
  - GitHub Camo Image Proxy Constraints
  - SVG 2 Integration (Image Context)
---

## Summary

Enforce GitHub Camo and `<img>`-context compatibility on `standalone` SVGs by disallowing `<foreignObject>` elements and CSS `var(--*)` custom properties.

## Why

When rendered via GitHub's Camo proxy or an HTML `<img>` element, external host CSS custom properties do not exist (`var(--fg)` resolves to invalid/black) and `<foreignObject>` HTML subtrees are blocked or stripped for security isolation.

## Implement & Fix

In `standalone` SVGs, use explicit inline `#hex` palette colors (paired light/dark files or `@media (prefers-color-scheme: dark)` with `#hex` values) and pure SVG `<text>` / `<tspan>` elements instead of `<foreignObject>` or `var(--*)`.

## Do NOT

- Do not reference `var(--*)` CSS custom properties or `<foreignObject>` in `standalone` SVGs.
- Do not omit explicit background or foreground `#hex` fills when targeting dark/light README embeds.
