---
title: Diagram & Rendered Rules (5)
description: Detailed reference for all 5 Miter diagram rules — 4 rendered Chrome getBBox() geometry probes and 1 static non-scaling-stroke rule.
---

Four diagram rules execute inside a local headless Chrome/Chromium sandbox (`@judexlabs/miter-renderer`) measuring real `getBBox()`, `getScreenCTM()`, and `getPointAtLength()` geometry normalized to `viewBox` user units. One rule (`non-scaling-stroke`) runs statically.

### `miter/diagram/edge-crosses-text`

<DocsBadge text="rendered" variant="note" /> <DocsBadge text="warn" variant="caution" /> Profiles: `diagram`

Warn when a connector edge (`marker-start`/`marker-end`, `data-miter-role="edge"`, or `<line>`/`<polyline>`/open `<path>` of length `>= 24`) intersects a `<text>` bounding box sampled along `getPointAtLength()` without an opaque backdrop in between.

- **Why:** Diagram arrows crossing directly over text labels severely degrade legibility even when node boxes themselves do not collide.
- **Implement & Fix:** Route edges cleanly around label regions, offset edge labels perpendicular to the path, or place an opaque `<rect data-miter-role="backdrop">` between the edge and `<text>` in SVG paint order.
- **Do NOT:**
  - Do not place edge label `<text>` directly over a stroke path without a backdrop rect or offset.
  - Do not disable edge diagnostics globally instead of fixing path routing.
- **Standards:** SVG 2 Path Geometry §getPointAtLength

### `miter/diagram/element-collision`

<DocsBadge text="rendered" variant="note" /> <DocsBadge text="error" variant="danger" /> Profiles: `diagram`

Detect unintended rendered overlap (`> 2 x 2` user units) between non-nested sibling closed nodes (`>= 24 x 16` user units) or independent `<text>` labels in `diagram` SVGs.

- **Why:** When generated diagrams miscalculate cumulative widths or spacing, sibling boxes and labels collide visually and become unreadable.
- **Implement & Fix:** Run `miter inspect` to get exact rendered bounding boxes and separate colliding nodes with explicit spacing (multiples of 8px). Ancestor-descendant containment, canvas backgrounds (`>= 85%` canvas area), thin dividers (`min(w, h) <= 4`), and elements with `data-miter-role="bg"` or `data-miter-role="decor"` are automatically excluded.
- **Do NOT:**
  - Do not use `data-miter-role="bg"` or `data-miter-role="decor"` on foreground diagram nodes to suppress real overlaps.
  - Do not blindly shift nodes automatically in `--fix`; adjust layout coordinates intentionally.
- **Standards:** SVG 2 Geometry & Bounding Boxes

### `miter/diagram/non-scaling-stroke`

<DocsBadge text="static" variant="note" /> <DocsBadge text="warn" variant="caution" /> <DocsBadge text="autofixable" variant="tip" /> Profiles: `diagram`

Recommend `vector-effect="non-scaling-stroke"` on stroked geometric elements in `diagram` SVGs.

- **Why:** When architecture diagrams scale down into narrow cards or mobile viewports, unscaled strokes become hairline-thin or vanish; `non-scaling-stroke` keeps connector and border weights crisp at every zoom level.
- **Implement & Fix:** Add `vector-effect="non-scaling-stroke"` to stroked `<path>`, `<line>`, `<polyline>`, `<polygon>`, `<rect>`, `<circle>`, and `<ellipse>` elements in `diagram` SVGs (skipping elements with `stroke="none"`). `--fix` adds `vector-effect="non-scaling-stroke"` deterministically.
- **Do NOT:**
  - Do not apply `non-scaling-stroke` blindly to `icon` or `illustration` artwork where proportional stroke scaling is intended.
  - Do not modify elements whose effective stroke is `none` or width `0`.
- **Standards:** SVG 2 Painting §vector-effect

### `miter/diagram/text-bbox-overflow`

<DocsBadge text="rendered" variant="note" /> <DocsBadge text="error" variant="danger" /> Profiles: `diagram`, `illustration`, `standalone`

Verify in rendered Chrome DOM that every `<text>` / `<tspan>` fits inside its host container shape (the smallest closed shape enclosing its center point with area `< 85%` of canvas area) with `<= 0.5` user-unit overflow and `>= 2` user-unit inner padding.

- **Why:** Real browser font metrics (including CJK fallback and bold weights) differ from static string-length estimates, causing diagram labels to overflow their enclosing node boxes.
- **Implement & Fix:** Inspect the label and host box coordinates with `miter inspect`, then widen the container box, wrap text into `<tspan>` lines, or adjust `font-size`. Background plates (`>= 85%` canvas area) and `<pattern>` fill rects are excluded as host candidates.
- **Do NOT:**
  - Do not estimate text width in JavaScript using fixed per-character pixel constants.
  - Do not shrink diagram fonts below legible sizes instead of resizing the node box on an 8px grid.
- **Standards:** SVG 2 Text Layout & getBBox

### `miter/diagram/viewbox-clipping`

<DocsBadge text="rendered" variant="note" /> <DocsBadge text="error" variant="danger" /> Profiles: `icon`, `illustration`, `diagram`, `standalone`

Verify in rendered Chrome DOM that every visible element's `getBBox()` transformed via `svgRoot.getScreenCTM().inverse().multiply(el.getScreenCTM())` fits inside the root `viewBox` within a `1` user-unit tolerance.

- **Why:** Transforms, strokes, and unmeasured text baselines frequently push shapes outside the `viewBox`, silently cropping labels and arrows at viewport edges.
- **Implement & Fix:** Run `miter inspect` to read normalized `viewBox` coordinates and either expand `viewBox` or reposition clipped elements inside bounds. Elements intentionally clipped by a `<clipPath>` or `<mask>`, or tagged `data-miter-ignore`, are exempt.
- **Do NOT:**
  - Do not guess rendered text/transform bounds using static attribute arithmetic alone.
  - Do not use `data-miter-ignore` to silence genuinely cropped labels or shapes.
- **Standards:** SVG 2 Coordinate Systems §getBBox & getScreenCTM
