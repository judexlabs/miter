---
id: miter/core/defs-id-collision
category: core
layer: static
profiles: [icon, illustration, diagram, standalone]
severity: error
profileSeverities: { icon: error, illustration: error, diagram: error, standalone: warn }
autofixable: true
status: active
standards:
  - HTML Living Standard §3.2.6.1 id
  - SVG 2 Document Structure
---

## Summary

Prevent `<defs>` and referenceable SVG `id` collisions caused by duplicate IDs within a document, duplicate IDs across scanned files, or generic exporter IDs (`clip0`, `clipPath1`, `paint0_linear`, `filter0_d`, `grad1`, `mask0`, `Layer_1`).

## Why

Inline SVGs share a single HTML document ID namespace. When two icons or illustrations both define `id="clip0"` or `id="paint0_linear"`, `url(#clip0)` resolves to the first element in DOM order, silently corrupting or hiding later graphics.

## Implement & Fix

Name IDs with a unique, descriptive prefix (e.g. `id="hero-bar-clip"`). Note: duplicate IDs within a document are `error` in any profile; cross-file duplicates are `error` for inline web profiles (`icon`, `illustration`, `diagram`) and exclude `standalone`; generic exporter IDs in `standalone` are `warn`. Running `--fix` rewrites IDs on `<defs>` children and top-level `<clipPath>`, `<mask>`, `<pattern>`, `<marker>`, `<linearGradient>`, `<radialGradient>`, `<filter>`, and `<symbol>` elements—along with matching `url(#id)`, `href="#id"`, and `xlink:href="#id"` references—using a deterministic `m-<6hex>-` prefix derived from the relative path (or normalized content for inline inputs). IDs already matching `^m-[0-9a-f]{6}-` are skipped for strict idempotence.

## Do NOT

- Do not reuse generic design-tool export IDs (`clip0`, `clipPath1`, `paint0_linear`, `filter0_d`, `grad1`, `mask0`, `Layer_1`).
- Do not fail semantic, non-colliding custom IDs (such as `hero-bar-clip` or `bp-grid`) in single-file checks.
