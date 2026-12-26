---
id: miter/motion/require-reduced-motion
category: motion
layer: static
profiles: [icon, illustration, diagram, standalone]
severity: error
autofixable: true
status: active
standards:
  - Media Queries Level 5 §prefers-reduced-motion
  - WCAG 2.2 SC 2.3.3 Animation from Interactions
---

## Summary

Require `@media (prefers-reduced-motion: reduce)` coverage whenever an SVG contains CSS animations/transitions or SMIL `<animate*>` elements.

## Why

Motion-sensitive users rely on OS reduced-motion preferences to suppress continuous, parallax, or large-displacement SVG animations without losing access to the underlying graphic.

## Implement & Fix

Add a `@media (prefers-reduced-motion: reduce)` rule targeting the animated selectors (`animation: none; transition: none;`). `--fix` is **CSS-animation-only**: it stamps `data-miter-scope="m-<6hex>"` on the root `<svg>` and injects a scoped reduced-motion rule using `[data-miter-scope="m-<6hex>"] ...` (never bare `* { ... }`). For SMIL `<animate*>` elements, `--fix` does not modify the SVG; instead group pure decorative motion elements under `.motion-only` and hide only `.motion-only` under `@media (prefers-reduced-motion: reduce)`.

## Do NOT

- Do not inject bare global `* { animation: none !important; }` CSS that leaks into host web pages.
- Do not hide the entire SMIL host shape (`display: none`) when it also conveys essential static geometry.
