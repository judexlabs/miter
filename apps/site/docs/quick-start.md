---
title: Quick Start
description: Run a complete Miter verification loop — check, fix --dry-run, inspect --json --render-png, and explain — in under two minutes.
---

This walkthrough uses a single architecture diagram SVG to demonstrate Miter's end-to-end verification, safe autofix, Chrome geometry inspection, and rule explanation loop.

## Sample SVG

Save this snippet as `assets/diagrams/service.svg`:

```svg
<svg width="320" height="120" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <clipPath id="clip0">
      <rect x="0" y="0" width="320" height="120" />
    </clipPath>
  </defs>
  <rect x="20.12345" y="24" width="120" height="56" rx="8" fill="var(--card)" stroke="var(--border)" />
  <text x="80" y="56" text-anchor="middle" fill="var(--fg)">API Gateway Service</text>
</svg>
```

This graphic is valid XML, yet it omits `viewBox`, uses 5 decimal places, reuses the generic exporter ID `clip0`, omits `vector-effect="non-scaling-stroke"`, and risks overflowing its enclosing `<rect>` once rendered with real fonts.

::: tip Running from a local checkout
Replace `npx @judexlabs/miter` with `node packages/cli/dist/cli.js` whenever `@judexlabs/miter` is not yet published on npm.
:::

## 1. Audit with `miter check`

Run static checks together with Chrome rendered geometry probes (`auto` mode gracefully skips rendered rules with `CHROME_UNAVAILABLE` if Chrome is absent; pass `--rendered` to fail closed):

```bash
npx @judexlabs/miter check --rendered assets/diagrams/service.svg
```

For fast local iteration without spawning Chrome, add `--static-only`:

```bash
npx @judexlabs/miter check --static-only assets/diagrams/service.svg
```

Findings print as deterministic single-line diagnostics ending with a summary line and exit code (`0` pass, `1` errors or warning budget exceeded, `2` fatal/parse/environment error).

## 2. Preview Safe Autofixes with `fix --dry-run`

Preview deterministic repairs before touching disk:

```bash
npx @judexlabs/miter fix --dry-run assets/diagrams/service.svg
```

In this example, Miter proposes:

- `miter/core/require-viewbox` — inserts `viewBox="0 0 320 120"` derived from explicit positive `width`/`height`.
- `miter/core/coordinate-precision` — rounds `20.12345` to `20.12`.
- `miter/core/defs-id-collision` — renames `clip0` to an idempotent `m-<6hex>-clip0` prefix and updates references.
- `miter/diagram/non-scaling-stroke` — adds `vector-effect="non-scaling-stroke"` to the stroked `<rect>`.

When satisfied, drop `--dry-run` to write atomically and immediately re-verify:

```bash
npx @judexlabs/miter fix assets/diagrams/service.svg
```

Notice what Miter refuses to fabricate: it does not invent a `<title>`, guess replacement CSS variable names for `#hex` colors, or shift node box widths automatically.

## 3. Inspect Real Geometry with `miter inspect`

Measure real Chrome bounding boxes, container padding, `<defs>` IDs, and resolved font families in normalized `viewBox` user units, and optionally capture a PNG raster preview:

```bash
npx @judexlabs/miter inspect assets/diagrams/service.svg --json --render-png out/service.png
```

Inspect the reported `bbox` and `padding` on the `<text>` element relative to its enclosing `<rect>` host, then widen the box or shorten/wrap the label with `<tspan>` until padding is at least `2` user units on every side.

## 4. Explain Any Rule with `miter explain`

Read the authoritative `Summary`, `Why`, `Implement & Fix`, `Do NOT`, and `Standards` metadata straight from the compiled catalog:

```bash
npx @judexlabs/miter explain miter/diagram/text-bbox-overflow
```

Re-run `npx @judexlabs/miter check --rendered assets/diagrams/service.svg` to confirm exit code `0`.

## Next Steps

- Tune profiles and ignore globs in [Profiles & Config](/docs/profiles-and-config).
- Review all subcommands, flags, and SARIF 2.1.0 output in [CLI & Output Formats](/docs/cli-and-formats).
- Set up coding agents in [MCP & Agent Skills](/docs/mcp-and-skills).
