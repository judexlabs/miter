---
title: Core Rules (10)
description: Detailed reference for all 10 static Miter core rules covering viewBox, coordinate precision, defs ID collisions, colors, embeds, budgets, filters, a11y, foreignObject, and Camo safety.
---

All 10 core rules run in the zero-browser static layer (`@judexlabs/miter-core`) using `htmlparser2`/`domhandler`, `css-tree`, and `svg-pathdata`.

### `miter/core/coordinate-precision`

<DocsBadge text="static" variant="note" /> <DocsBadge text="warn" variant="caution" /> <DocsBadge text="autofixable" variant="tip" /> Profiles: `icon`, `illustration`, `diagram`, `standalone`

Limit decimal precision on geometric attributes and `<path d="...">` coordinates to at most 2 decimal places by default (configurable via `decimals`).

- **Why:** Design-tool exports frequently emit 5–8 decimal digits (`12.345678`) that bloat payload size, introduce sub-pixel noise in diffs, and slow down parsing without improving visual fidelity.
- **Implement & Fix:** Round coordinates in `viewBox`, `x`, `y`, `x1`, `y1`, `x2`, `y2`, `cx`, `cy`, `r`, `rx`, `ry`, `width`, `height`, `points`, and `<path d="...">` commands to `<= 2` decimal places (stripping trailing zeros). `--fix` uses `svg-pathdata` for lossless numeric truncation without altering path topology or `data-part` attributes.
- **Do NOT:**
  - Do not merge separate `<path>` elements or strip `data-part` / `data-layer` attributes to reduce file size.
  - Do not round `opacity`, `stroke-opacity`, `fill-opacity`, `offset`, `stdDeviation`, or `transform` matrix coefficients aggressively where sub-0.01 precision matters.
- **Standards:** SVG 2 Paths & Coordinates

### `miter/core/defs-id-collision`

<DocsBadge text="static" variant="note" /> <DocsBadge text="icon/ill/diag: error · standalone: warn" variant="caution" /> <DocsBadge text="autofixable" variant="tip" /> Profiles: `icon`, `illustration`, `diagram`, `standalone`

Prevent `<defs>` and referenceable SVG `id` collisions caused by duplicate IDs within a document, duplicate IDs across scanned files, or generic exporter IDs (`clip0`, `clipPath1`, `paint0_linear`, `filter0_d`, `grad1`, `mask0`, `Layer_1`).

- **Why:** Inline SVGs share a single HTML document ID namespace. When two icons or illustrations both define `id="clip0"` or `id="paint0_linear"`, `url(#clip0)` resolves to the first element in DOM order, silently corrupting or hiding later graphics.
- **Implement & Fix:** Name IDs with a unique, descriptive prefix (e.g. `id="hero-bar-clip"`). Duplicate IDs within a document are `error` in any profile; cross-file duplicates are `error` for inline web profiles (`icon`, `illustration`, `diagram`) and exclude `standalone`; generic exporter IDs in `standalone` are `warn`. Running `--fix` rewrites IDs on `<defs>` children and top-level `<clipPath>`, `<mask>`, `<pattern>`, `<marker>`, `<linearGradient>`, `<radialGradient>`, `<filter>`, and `<symbol>` elements—along with matching `url(#id)`, `href="#id"`, and `xlink:href="#id"` references—using a deterministic `m-<6hex>-` prefix derived from the relative path (or normalized content for inline inputs). IDs already matching `^m-[0-9a-f]{6}-` are skipped for strict idempotence.
- **Do NOT:**
  - Do not reuse generic design-tool export IDs (`clip0`, `clipPath1`, `paint0_linear`, `filter0_d`, `grad1`, `mask0`, `Layer_1`).
  - Do not fail semantic, non-colliding custom IDs (such as `hero-bar-clip` or `bp-grid`) in single-file checks.
- **Standards:** HTML Living Standard §3.2.6.1 id · SVG 2 Document Structure

### `miter/core/expensive-filter`

<DocsBadge text="static" variant="note" /> <DocsBadge text="icon: error · ill/diag/standalone: warn" variant="caution" /> Profiles: `icon`, `illustration`, `diagram`, `standalone`

Flag expensive SVG filter primitives (`feGaussianBlur`, `feTurbulence`, `feDisplacementMap`) and any `<filter>` applied to an animated element (`error` for `icon` or animated targets; `warn` for static `illustration`, `diagram`, and `standalone`).

- **Why:** Large-area Gaussian blurs, procedural noise (`feTurbulence`), and displacement maps trigger CPU/GPU offscreen buffer allocations and heavy repaints on every frame, especially when combined with CSS or SMIL animation.
- **Implement & Fix:** Replace `<filter>` drop shadows on icons with clean geometry or CSS `box-shadow` on the container; keep static glows tightly bounded by `filterUnits` and avoid referencing `<filter>` on elements targeted by CSS animations, transitions, or `<animate*>` elements.
- **Do NOT:**
  - Do not attach `<filter>` effects to UI `icon` assets or continuously animated layers.
  - Do not rely on `feTurbulence` / `feDisplacementMap` over full-viewport backgrounds.
- **Standards:** Filter Effects Module Level 1

### `miter/core/no-foreign-object-export`

<DocsBadge text="static" variant="note" /> <DocsBadge text="warn" variant="caution" /> Profiles: `icon`, `illustration`

Warn when `<foreignObject>` is used inside `icon` or `illustration` SVGs.

- **Why:** `<foreignObject>` embeds HTML layout engines inside SVG, producing inconsistent font metrics, clipping, and broken vector exports across browsers, design tools, and `<img>` contexts.
- **Implement & Fix:** Replace `<foreignObject>` HTML fragments in icons and illustrations with native SVG `<text>`, `<tspan>`, `<rect>`, and `<path>` elements, or move rich HTML UI outside the `<svg>` into surrounding DOM markup.
- **Do NOT:**
  - Do not rely on `<foreignObject>` for icon labels, badges, or portable vector illustrations.
  - Do not assume `<foreignObject>` content will appear in `<img>` tags or exported PNG/SVG workflows.
- **Standards:** SVG 2 Embedded Content §foreignObject

### `miter/core/no-hardcoded-color`

<DocsBadge text="static" variant="note" /> <DocsBadge text="icon/ill: error · diag: warn" variant="caution" /> Profiles: `icon`, `illustration`, `diagram`

Disallow hardcoded color literals (`#hex`, `rgb()`, `rgba()`, `hsl()`, `hsla()`, `oklch()`, named colors) in `icon`, `illustration`, and `diagram` profiles; allow `none`, `currentColor`, `transparent`, and `var(--*)`.

- **Why:** Inline web SVGs with hardcoded `#hex` fills or strokes break dark mode, high-contrast themes, and host design-system token inheritance. In `standalone` (GitHub Camo / static image) exports, inline `#hex` is intentionally permitted.
- **Implement & Fix:** Use `currentColor` for monochrome UI `icon` strokes/fills and CSS custom properties (`var(--fg)`, `var(--muted)`, `var(--accent)`) with optional safe fallback values for `illustration` and `diagram` assets. Set `data-miter-profile="standalone"` for static README/Camo exports that require self-contained `#hex` colors.
- **Do NOT:**
  - Do not guess or auto-replace `#hex` values with fabricated CSS variable names via `--fix`.
  - Do not use `var(--*)` inside `standalone` Camo-safe SVGs; `standalone` disables this rule and enforces `standalone-camo-safe` instead.
- **Standards:** CSS Color 4 · CSS Custom Properties

### `miter/core/no-unsafe-embed`

<DocsBadge text="static" variant="note" /> <DocsBadge text="error" variant="danger" /> Profiles: `icon`, `illustration`, `diagram`, `standalone`

Forbid `<script>` elements, inline `on*` event handler attributes, `javascript:` URIs, external `http(s)://` resource URLs, and CSS `@import` rules inside SVG documents.

- **Why:** Embedded scripts, event handlers, and `javascript:` URIs create XSS vectors when SVGs are rendered inline or opened directly, while external `http(s)://` links and `@import` rules leak user metadata, break offline/sandboxed rendering, and fail Content Security Policy checks.
- **Implement & Fix:** Remove all `<script>` tags, `on*` attributes (such as `onload`, `onclick`, `onerror`), `javascript:` hrefs, `@import` rules, and external `http(s)://` asset/font references. Use self-contained geometry, inline `<style>` rules, or local `<defs>` `#id` references instead.
- **Do NOT:**
  - Do not fetch remote fonts, images, or stylesheets via `http://` or `https://` inside an SVG asset.
  - Do not embed interactive JavaScript inside static or inline vector assets.
- **Standards:** OWASP SVG Security · SVG 2 Scripting & External Resources

### `miter/core/node-budget`

<DocsBadge text="static" variant="note" /> <DocsBadge text="warn" variant="caution" /> Profiles: `icon`, `illustration`, `diagram`, `standalone`

Enforce a per-profile limit on basic geometric primitive elements (`path`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`): `icon <= 16`, `illustration <= 300`, `diagram <= 500`, and `standalone <= 500`.

- **Why:** Excessive SVG DOM nodes bloat HTML/bundle size, increase style/layout recalculation cost, and usually indicate unsimplified raster-to-vector traces or uncollapsed micro-fragments.
- **Implement & Fix:** Simplify overly dense curves, remove invisible zero-opacity scaffolding, or merge static non-animated decorative fragments in the source authoring tool. Adjust `rules["miter/core/node-budget"].maxNodes` in `miter.json` only for legitimately complex diagrams or illustrations.
- **Do NOT:**
  - Do not blindly merge distinct `data-part` or `data-layer` semantic groups just to lower node count.
  - Do not strip `text` or structural `<g>` semantics while trimming primitives.
- **Standards:** Web Performance Core Web Vitals (DOM Size)

### `miter/core/require-a11y-semantics`

<DocsBadge text="static" variant="note" /> <DocsBadge text="warn" variant="caution" /> Profiles: `icon`, `illustration`, `diagram`, `standalone`

Require explicit accessibility semantics on the root `<svg>`: decorative `icon` SVGs must set `aria-hidden="true"` and `focusable="false"`, or expose `role="img"` with a non-empty `<title>` or `aria-label`; `illustration`, `diagram`, and `standalone` SVGs must expose `role="img"` with a non-empty `<title>` or `aria-label`.

- **Why:** Without explicit ARIA semantics, screen readers either skip meaningful diagrams or announce raw path counts and unlabeled graphics, and older/embedded focus engines may tab into decorative icons.
- **Implement & Fix:** For decorative inline icons paired with visible text, add `aria-hidden="true" focusable="false"` to `<svg>`. For standalone icons, illustrations, diagrams, and exported assets, add `role="img"` plus either a descriptive `<title>` child (optionally linked via `aria-labelledby`) or an `aria-label` attribute.
- **Do NOT:**
  - Do not auto-generate meaningless placeholder `<title>` text via `--fix`.
  - Do not set `aria-hidden="true"` on informative diagrams or charts that lack surrounding text alternatives.
- **Standards:** WAI-ARIA Graphics Module · WCAG 2.2 SC 1.1.1 Non-text Content

### `miter/core/require-viewbox`

<DocsBadge text="static" variant="note" /> <DocsBadge text="error" variant="danger" /> <DocsBadge text="autofixable" variant="tip" /> Profiles: `icon`, `illustration`, `diagram`, `standalone`

Require a valid `viewBox` attribute (`minX minY width height` with positive `width` and `height`) on the root `<svg>` element across all profiles.

- **Why:** Without `viewBox`, an SVG cannot scale proportionally across container sizes or viewports, causing clipped artwork or distorted aspect ratios when embedded in UI, docs, or `<img>` tags.
- **Implement & Fix:** Add `viewBox="0 0 <width> <height>"` to the root `<svg>` element using positive finite dimensions. When `--fix` runs and the root `<svg>` has explicit positive numeric `width` and `height` attributes, `miter` inserts `viewBox="0 0 <width> <height>"` deterministically.
- **Do NOT:**
  - Do not invent an arbitrary `viewBox` when both `width` and `height` are missing or percentage-based; inspect the artwork bounds first.
  - Do not specify a `viewBox` with zero or negative width/height.
- **Standards:** SVG 2 §8.2 viewBox · W3C SVG Accessibility

### `miter/core/standalone-camo-safe`

<DocsBadge text="static" variant="note" /> <DocsBadge text="error" variant="danger" /> Profiles: `standalone`

Enforce GitHub Camo and `<img>`-context compatibility on `standalone` SVGs by disallowing `<foreignObject>` elements and CSS `var(--*)` custom properties.

- **Why:** When rendered via GitHub's Camo proxy or an HTML `<img>` element, external host CSS custom properties do not exist (`var(--fg)` resolves to invalid/black) and `<foreignObject>` HTML subtrees are blocked or stripped for security isolation.
- **Implement & Fix:** In `standalone` SVGs, use explicit inline `#hex` palette colors (paired light/dark files or `@media (prefers-color-scheme: dark)` with `#hex` values) and pure SVG `<text>` / `<tspan>` elements instead of `<foreignObject>` or `var(--*)`.
- **Do NOT:**
  - Do not reference `var(--*)` CSS custom properties or `<foreignObject>` in `standalone` SVGs.
  - Do not omit explicit background or foreground `#hex` fills when targeting dark/light README embeds.
- **Standards:** GitHub Camo Image Proxy Constraints · SVG 2 Integration (Image Context)
