---
title: Profiles & Config
description: Choose among icon, illustration, diagram, and standalone profiles, understand precedence, configure miter.json, and apply data-miter-* hints.
---

Inline web SVGs and static GitHub README graphics have opposite constraints. Inline icons need `currentColor` or `var(--*)` so dark mode works, whereas GitHub Camo and `<img>` contexts strip host CSS custom properties and require explicit `#hex` colors. Miter resolves this conflict with four scenario profiles.

## The Four Profiles

| Profile        | Typical Use                         | Color Policy                                                      | Node Budget | Rendered Geometry Checks                                                           |
| -------------- | ----------------------------------- | ----------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------- |
| `icon`         | Inline UI icons                     | `currentColor` / `var(--*)`; `#hex` is `error`                    | `<= 16`     | `viewbox-clipping`                                                                 |
| `illustration` | Inline layered scenes               | `var(--*)`; `#hex` is `error`                                     | `<= 300`    | `viewbox-clipping`, `text-bbox-overflow`                                           |
| `diagram`      | Architecture & flow charts          | CSS variables preferred; `#hex` is `warn`                         | `<= 500`    | `viewbox-clipping`, `text-bbox-overflow`, `element-collision`, `edge-crosses-text` |
| `standalone`   | GitHub README / Camo / `<img>` SVGs | Explicit `#hex` allowed; `var(--*)` & `<foreignObject>` forbidden | `<= 500`    | `viewbox-clipping`, `text-bbox-overflow`                                           |

Severity differences across profiles apply to three core rules:

- `miter/core/defs-id-collision` — `error` in `icon`, `illustration`, and `diagram`; `warn` for generic exporter IDs in `standalone` (within-document duplicate IDs remain `error` in every profile).
- `miter/core/expensive-filter` — `error` in `icon` (or on any animated element); `warn` in static `illustration`, `diagram`, and `standalone`.
- `miter/core/no-hardcoded-color` — `error` in `icon` and `illustration`; `warn` in `diagram`; disabled in `standalone` (which runs `miter/core/standalone-camo-safe` instead).

## Profile Resolution Precedence

Miter resolves each SVG's profile in strict descending order and records which tier won in `profileSource`:

1. **CLI flag or MCP argument (`flag`):** `--profile <name>` in CLI or `profile` in MCP tools.
2. **Root SVG attribute (`attribute`):** `<svg data-miter-profile="standalone">`.
3. **Config glob (`config`):** First matching entry in `miter.json` `profiles`.
4. **Deterministic heuristic (`inferred`):**
   - Contains `<text>` or `<marker>` → `diagram`.
   - Else valid `viewBox` with `max(width, height) <= 48` and `<= 24` geometric primitives (`path`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`) → `icon`.
   - Otherwise → `illustration`.

::: info Always tag standalone SVGs
Heuristics never infer `standalone` because static README graphics look structurally identical to inline `illustration` or `diagram` SVGs. Tag them with `data-miter-profile="standalone"` or match them in `miter.json`.
:::

## `miter.json` Schema

By default, Miter looks for `miter.json` in the current working directory (override with `--config <path>` or MCP `configPath`). The schema uses strict validation — unknown top-level or rule-override keys are rejected with exit code `2`.

```json
{
  "profiles": {
    "assets/icons/**/*.svg": "icon",
    "assets/diagrams/**/*.svg": "diagram",
    "profile/**/*.svg": "standalone"
  },
  "rules": {
    "miter/core/coordinate-precision": {
      "severity": "warn",
      "decimals": 2
    },
    "miter/core/node-budget": {
      "maxNodes": 24
    },
    "miter/diagram/non-scaling-stroke": "off"
  },
  "ignore": ["dist/**", "node_modules/**"]
}
```

### Top-Level Keys

- `profiles` — Map of POSIX glob patterns to `"icon" | "illustration" | "diagram" | "standalone"`.
- `rules` — Map of rule IDs to either a shorthand severity (`"off" | "warn" | "error"`) or a strict override object containing optional:
  - `severity`: `"off" | "warn" | "error"`.
  - `decimals`: integer `0`–`10` (used by `miter/core/coordinate-precision`, default `2`).
  - `maxNodes`: integer `>= 1` (used by `miter/core/node-budget`).
- `ignore` — Array of POSIX glob patterns excluded during target discovery.

Invalid glob syntax (empty strings, leading/trailing whitespace, null bytes, or unbalanced `[...]` / `{...}`) fails config parsing cleanly.

## Structural Data Attributes

Use sparingly to clarify diagram semantics without disabling real checks:

- `data-miter-profile="icon|illustration|diagram|standalone"` — Pins the profile on the root `<svg>`.
- `data-miter-role="bg|backdrop|decor|edge|node"` — Clarifies element intent during rendered geometry checks:
  - `bg` / `decor`: excluded from `element-collision` checks between foreground nodes.
  - `backdrop`: recognized as an opaque paint-order separator between an edge and `<text>` in `edge-crosses-text`.
  - `edge`: marks a connector path explicitly for `edge-crosses-text`.
  - `node`: marks a foreground diagram node.
- `data-miter-ignore` — Exempts intentionally decorative elements from rendered clipping/overflow/collision heuristics. Never use it to silence cropped labels or real overlaps.
- `data-motion="ambient"` — Explicit opt-in for intentional continuous ambient icon animations under `miter/motion/no-unbounded-infinite-loop`.
- `data-miter-scope="m-<6hex>"` — Managed automatically by `miter fix` for scoped CSS `@media (prefers-reduced-motion: reduce)` rules.
