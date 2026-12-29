---
title: Safe Autofix & Inspect
description: Learn which 6 rules Miter autofixes deterministically, what Miter refuses to guess, and how miter inspect reports real Chrome getBBox() geometry.
---

Miter applies conservative, idempotent source edits during `miter fix` (and MCP `miter_fix`). Every fix runs in a fixed pass order, preserves semantic `data-*` attributes, and immediately re-audits the transformed SVG.

## The 6 Safe Deterministic Autofixes

1. **`miter/core/require-viewbox`:** When the root `<svg>` lacks a valid `viewBox` but declares explicit positive numeric `width` and `height` (optional `px` suffix), inserts `viewBox="0 0 <width> <height>"`.
2. **`miter/core/coordinate-precision`:** Rounds geometric attributes (`viewBox`, `x`, `y`, `x1`, `y1`, `x2`, `y2`, `cx`, `cy`, `r`, `rx`, `ry`, `width`, `height`, `points`) and `<path d="...">` command coordinates via `svg-pathdata` to `decimals` (default `2`), stripping trailing zeros while refusing to round positive `viewBox`/`width`/`height` dimensions down to `0`.
3. **`miter/core/defs-id-collision`:** Renames duplicate IDs and generic exporter IDs (`clip0`, `clipPath1`, `paint0_linear`, `filter0_d`, `grad1`, `mask0`, `Layer_1`) using a deterministic `m-<6hex>-` prefix derived from the relative path (or normalized inline content), rewriting matching `url(#id)`, `href="#id"`, `xlink:href="#id"`, and `<style>` references. IDs already matching `^m-[0-9a-f]{6}-` are skipped for strict idempotence.
4. **`miter/motion/require-transform-box`:** Inserts `transform-box: fill-box;` into single-selector non-universal CSS rule blocks that animate `transform` when no effective `transform-box` is already declared.
5. **`miter/motion/require-reduced-motion` (CSS-animation-only):** Stamps `data-miter-scope="m-<6hex>"` on the root `<svg>` and injects a scoped `@media (prefers-reduced-motion: reduce)` rule targeting `svg[data-miter-scope="m-<6hex>"] ...` (never bare `* { ... }`).
6. **`miter/diagram/non-scaling-stroke`:** Adds `vector-effect="non-scaling-stroke"` to stroked shapes in `diagram` SVGs whose effective stroke is active and not already controlled via CSS `vector-effect`.

## Explicit Refusals (What `--fix` Never Invents)

Safety beats cleverness. Miter intentionally leaves semantic and destructive edits to the author or coding agent:

- **No invented `<title>` or `aria-label` copy:** `miter/core/require-a11y-semantics` is never autofixed with placeholder strings.
- **No guessed semantic color tokens:** `miter/core/no-hardcoded-color` never replaces `#hex` values with fabricated `var(--*)` names.
- **No automatic `pathLength="1"` rewrite:** `miter/motion/require-path-length-one` never mutates user-unit `stroke-dasharray` / `stroke-dashoffset` or repeating dashed marching-ants loops.
- **No SMIL element hiding:** `miter/motion/require-reduced-motion` leaves SMIL `<animate*>` elements untouched rather than hiding essential static geometry with `display: none`.
- **No arbitrary `viewBox` fabrication:** `miter/core/require-viewbox` skips SVGs missing positive numeric `width`/`height` or using percentages.
- **No blind layout shifting:** Rendered geometry findings (`viewbox-clipping`, `text-bbox-overflow`, `element-collision`, `edge-crosses-text`) require intentional coordinate edits guided by `miter inspect`.

::: info Pass guard on environment failures
When `miter fix` runs in `--rendered` or `--strict-env` mode and Chrome is unavailable (`MTR-ENV-001`), Miter skips writing edits to disk so unverified changes are not saved silently.
:::

## Chrome Geometry Inspection (`miter inspect`)

`miter inspect` mounts the SVG in headless Chrome (neutral HTML for `icon`/`illustration`/`diagram`; `image/svg+xml` for `standalone`), waits for `document.fonts.ready`, and evaluates `getBBox()`, `getScreenCTM()`, and container enclosure checks normalized to `viewBox` user units.

```bash
npx @judexlabs/miter inspect assets/diagrams/arch.svg --json --render-png out/arch.png
```

### JSON Output Fields (`schemaVersion: 1`)

| Field                       | Description                                                                                                                                                                                |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `schemaVersion`             | Always `1`.                                                                                                                                                                                |
| `file`                      | Display path relative to cwd.                                                                                                                                                              |
| `profile` / `profileSource` | Resolved profile and winning precedence source (`flag`, `attribute`, `config`, `inferred`).                                                                                                |
| `viewBox`                   | Parsed root `{ x, y, width, height }` or `null`.                                                                                                                                           |
| `elements`                  | Measured visible elements: `tag`, optional `id`, `selector`, optional `role`, `ignored`, normalized `bbox`, optional `parentBox`, and optional `padding` (`{ top, right, bottom, left }`). |
| `defsIds`                   | IDs discovered inside `<defs>`.                                                                                                                                                            |
| `resolvedFonts`             | Font family names reported by the browser for rendered text.                                                                                                                               |
| `pngPath`                   | Included only when `--render-png <out.png>` is supplied; absolute path of the written PNG (device scale factor `1`).                                                                       |

In MCP mode, `miter_inspect` returns the same structured JSON fields without writing a PNG file to disk.
