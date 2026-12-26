<div align="center">
  <a href="https://github.com/judexlabs/miter">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/judexlabs/.github/release/brand/judex-mark-dark.svg" />
      <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/judexlabs/.github/release/brand/judex-mark-light.svg" />
      <img alt="Miter" src="https://raw.githubusercontent.com/judexlabs/.github/release/brand/judex-mark-light.svg" width="48" height="48" />
    </picture>
  </a>
  <h1>Miter</h1>
  <p><strong>Precision SVG &amp; motion linter, Chrome <code>getBBox()</code> geometry inspector, safe autofixer, and MCP server.</strong></p>
  <p>
    <a href="https://miter.judexlabs.com">Website</a> &#183;
    <a href="https://miter.judexlabs.com/docs">Docs</a> &#183;
    <a href="https://miter.judexlabs.com/docs/rules">Rule Reference</a> &#183;
    <a href="./INSTALL.md">Agent &amp; MCP Setup</a> &#183;
    <a href="./CHANGELOG.md">Changelog</a> &#183;
    <a href="./specs/rules">Rule Specs</a> &#183;
    <a href="./plugins/miter/skills/svg-craft/SKILL.md">SVG Craft Skill</a>
  </p>
</div>

Miter catches the two failure modes traditional SVG linters miss: **valid-XML diagrams that clip, overlap, or overflow text in real browsers**, and **broken theme/motion/Camo invariants** across inline web SVGs and static README graphics.

## Why Miter

- **Dual-layer verification:** Combines millisecond static AST (`htmlparser2`/`domhandler`), CSS (`css-tree`), and path (`svg-pathdata`) checks with real local Chrome/Chromium `getBBox()`, `getScreenCTM()`, and `getPointAtLength()` geometry probes over Node 24+ built-in `WebSocket` CDP—with zero `playwright` or `puppeteer` dependency.
- **4 scenario profiles:** Separates `icon`, `illustration`, `diagram`, and GitHub Camo-safe `standalone` rules so inline web rules (requiring `currentColor`/`var(--*)`) never false-positive on static README SVGs (where `var(--*)` is forbidden).
- **Safe deterministic `--fix`:** Fixes missing `viewBox`, coordinate precision, `<defs>` ID collisions (`m-<6hex>-` idempotent prefixing), `transform-box: fill-box`, scoped CSS `prefers-reduced-motion`, and `non-scaling-stroke`—while refusing to invent `<title>` copy, guess semantic color tokens, break repeating dashed loops, or hide SMIL elements.
- **Agent-first Craft + Tool loop:** Compiles rule specs (`specs/rules/**`) deterministically into `specs/dist/catalog.json` and the `svg-craft` skill, paired with the `miter` tool skill and 5 stdio MCP tools (`miter_check`, `miter_fix`, `miter_inspect`, `miter_explain_rule`, `miter_list_rules`).

## Profiles

| Profile            | Typical Use                         | Color Policy                                                      | Node Budget | Rendered Geometry Checks                                                                   |
| :----------------- | :---------------------------------- | :---------------------------------------------------------------- | :---------- | :----------------------------------------------------------------------------------------- |
| **`icon`**         | Inline UI icons                     | `currentColor` / `var(--*)`; `#hex` is `error`                    | `<= 16`     | `viewbox-clipping`                                                                         |
| **`illustration`** | Inline layered scenes               | `var(--*)`; `#hex` is `error`                                     | `<= 300`    | `viewbox-clipping`, `text-bbox-overflow`                                                   |
| **`diagram`**      | Architecture & flow charts          | CSS variables preferred; `#hex` is `warn`                         | `<= 500`    | All 4 (`viewbox-clipping`, `text-bbox-overflow`, `element-collision`, `edge-crosses-text`) |
| **`standalone`**   | GitHub README / Camo / `<img>` SVGs | Explicit `#hex` allowed; `var(--*)` & `<foreignObject>` forbidden | `<= 500`    | `viewbox-clipping`, `text-bbox-overflow`                                                   |

Profile precedence: `--profile` / MCP `profile` flag (`"flag"`) > `<svg data-miter-profile="...">` (`"attribute"`) > `miter.json` `profiles` glob (`"config"`) > deterministic heuristic (`"inferred"`).

## 20 Core Rules

- **Core (10 static):** `miter/core/require-viewbox`, `miter/core/coordinate-precision`, `miter/core/no-hardcoded-color`, `miter/core/defs-id-collision`, `miter/core/node-budget`, `miter/core/expensive-filter`, `miter/core/require-a11y-semantics`, `miter/core/no-unsafe-embed`, `miter/core/standalone-camo-safe`, `miter/core/no-foreign-object-export`.
- **Motion (5 static):** `miter/motion/require-transform-box`, `miter/motion/require-path-length-one`, `miter/motion/no-layout-property-animation`, `miter/motion/no-unbounded-infinite-loop`, `miter/motion/require-reduced-motion`.
- **Diagram & Rendered Geometry (4 rendered + 1 static):** `miter/diagram/viewbox-clipping`, `miter/diagram/text-bbox-overflow`, `miter/diagram/element-collision`, `miter/diagram/edge-crosses-text`, `miter/diagram/non-scaling-stroke`.

## Quick Start

Prerequisites: **Node.js `>=24.0.0`** (local Chrome/Chromium is auto-discovered read-only for rendered checks and `inspect`, or override via `MITER_CHROME_PATH`).

```bash
# Audit with static + rendered checks (gracefully skips rendered rules if Chrome is absent)
npx @judexlabs/miter check assets/**/*.svg

# Fail closed if Chrome is unavailable
npx @judexlabs/miter check --rendered assets/diagrams/*.svg

# Static-only audit (zero browser discovery)
npx @judexlabs/miter check --static-only assets/**/*.svg

# Apply safe autofixes and re-verify (use --dry-run to preview)
npx @judexlabs/miter fix assets/**/*.svg

# Inspect rendered getBBox() coordinates in viewBox user units (optional PNG)
npx @judexlabs/miter inspect assets/diagrams/arch.svg --json --render-png /tmp/arch.png

# Explain any rule
npx @judexlabs/miter explain miter/diagram/element-collision
```

## Optional `miter.json`

```json
{
  "profiles": {
    "assets/icons/**/*.svg": "icon",
    "assets/diagrams/**/*.svg": "diagram",
    "profile/**/*.svg": "standalone"
  },
  "rules": {
    "miter/core/coordinate-precision": { "severity": "warn", "decimals": 2 },
    "miter/core/node-budget": { "maxNodes": 24 },
    "miter/diagram/non-scaling-stroke": "off"
  },
  "ignore": ["dist/**", "node_modules/**"]
}
```

## Agent & MCP Setup

See [`INSTALL.md`](./INSTALL.md) for Antigravity, Claude Code, Codex, and generic `mcpServers` / `skills` setup instructions.

## Development

```bash
pnpm install
node scripts/build-specs.ts --check
pnpm build
pnpm lint
pnpm test
```

## Dual Licensing

- Source code, schemas, CLI, renderer probe, MCP server, plugins, and site source: **MIT** (`LICENSE`).
- Specification prose and documentation under `specs/` and `apps/site/src/content/docs/**`: **CC BY 4.0** (`LICENSE-DOCS`).
- Brand marks, favicons, OpenGraph images, and trademarks: **All Rights Reserved** (`NOTICE`).
- Self-hosted variable fonts (`Inter`, `JetBrains Mono` via `@fontsource-variable/*`): **SIL OFL-1.1** (`NOTICE`).

---

<p align="center">
  Part of <a href="https://judexlabs.com"><strong>Judex Labs</strong></a> &#183;
  <a href="https://github.com/judexlabs">All Projects</a> &#183;
  <a href="https://judexlabs.com/docs">Docs</a> &#183;
  <a href="https://github.com/orgs/judexlabs/discussions">Discussions</a>
</p>
