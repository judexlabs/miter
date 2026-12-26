---
id: miter/core/expensive-filter
category: core
layer: static
profiles: [icon, illustration, diagram, standalone]
severity: warn
profileSeverities: { icon: error, illustration: warn, diagram: warn, standalone: warn }
autofixable: false
status: active
standards:
  - Filter Effects Module Level 1
---

## Summary

Flag expensive SVG filter primitives (`feGaussianBlur`, `feTurbulence`, `feDisplacementMap`) and any `<filter>` applied to an animated element (`error` for `icon` or animated targets; `warn` for static `illustration`, `diagram`, and `standalone`).

## Why

Large-area Gaussian blurs, procedural noise (`feTurbulence`), and displacement maps trigger CPU/GPU offscreen buffer allocations and heavy repaints on every frame, especially when combined with CSS or SMIL animation.

## Implement & Fix

Replace `<filter>` drop shadows on icons with clean geometry or CSS `box-shadow` on the container; keep static glows tightly bounded by `filterUnits` and avoid referencing `<filter>` on elements targeted by CSS animations, transitions, or `<animate*>` elements.

## Do NOT

- Do not attach `<filter>` effects to UI `icon` assets or continuously animated layers.
- Do not rely on `feTurbulence` / `feDisplacementMap` over full-viewport backgrounds.
