---
layout: home
title: Miter — Precision SVG & Motion Geometry Linter | Judex Labs
titleTemplate: false
description: Catch valid-XML SVGs that clip, overlap, or break theme and motion invariants. Dual-layer static AST + local Chrome getBBox() geometry checks, 4 profiles, 6 safe autofixes, and a 7-tool stdio MCP server.

hero:
  name: Miter
  text: Precision SVG &amp; motion geometry verification.
  tagline: Catch valid-XML SVGs that clip, overlap, or overflow text in real browsers — plus broken theme, motion, and GitHub Camo invariants across inline web SVGs and standalone exports. 20 rules (16 static / 4 rendered), 4 profiles, 6 autofixes, 7 MCP tools.
  actions:
    - theme: brand
      text: Open Playground
      link: /playground
    - theme: alt
      text: Browse Icons
      link: /icons
    - theme: alt
      text: Read Docs
      link: /docs

features:
  - title: Dual-Layer Verification
    details: Pairs millisecond static AST, CSS, and path checks with local Chrome/Chromium getBBox(), getScreenCTM(), and getPointAtLength() probes over Node 24+ native WebSocket CDP (16 static, 4 rendered).
    link: /docs/rules
  - title: Context-Aware Profiles
    details: Separates icon, illustration, diagram, and GitHub Camo-safe standalone policies so inline web rules never false-positive on static README graphics.
    link: /docs/profiles-and-config
  - title: Safe Deterministic --fix
    details: Repairs missing viewBox, coordinate precision, &lt;defs&gt; ID collisions, transform-box, scoped CSS prefers-reduced-motion, and non-scaling-stroke without inventing semantic copy.
    link: /docs/autofix-and-inspect
  - title: Spec-Compiled Craft &amp; MCP Loop
    details: Compiles specs/rules/ deterministically into specs/dist/catalog.json and the svg-craft skill, paired with the miter verification skill and 7 stdio MCP tools.
    link: /docs/mcp-and-skills
---

## Install Miter {#install}

Distributed as `@judexlabs/miter` (<ProductVersion product="miter" />) with <UpstreamCount source="miter" metric="rules" /> rules (<UpstreamCount source="miter" metric="staticRules" /> static / <UpstreamCount source="miter" metric="renderedRules" /> rendered), <UpstreamCount source="miter" metric="profiles" /> scenario profiles, <UpstreamCount source="miter" metric="autofixRules" /> autofixes, and <UpstreamCount source="miter" metric="mcpTools" /> stdio MCP tools. Requires Node.js `>=24.0.0`.

::: code-group

```sh [Antigravity]
agy plugin install https://github.com/judexlabs/miter/tree/release/plugins/miter
```

```text [Claude Code]
/plugin marketplace add judexlabs/miter
/plugin install miter@miter
```

```sh [Codex]
codex plugin marketplace add judexlabs/miter
codex plugin add miter@miter
```

```json [npx / MCP]
{
  "mcpServers": {
    "miter": {
      "command": "npx",
      "args": ["-y", "@judexlabs/miter", "mcp"]
    }
  }
}
```

```sh [Local]
pnpm install && pnpm build
node packages/cli/dist/cli.js check assets/**/*.svg
```

:::

::: info Optional local browser discovery
Local Chrome/Chromium is optional for static checks and required for `miter inspect` and rendered geometry audits. Miter discovers local binaries read-only and never downloads Chromium.
:::

## Scenario Profiles

| Profile        | Typical Use                         | Color Policy                                                      | Node Budget | Rendered Geometry Checks                                                                   |
| -------------- | ----------------------------------- | ----------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------ |
| `icon`         | Inline UI icons                     | `currentColor` / `var(--*)`; `#hex` is `error`                    | `<= 16`     | `viewbox-clipping`                                                                         |
| `illustration` | Inline layered scenes               | `var(--*)`; `#hex` is `error`                                     | `<= 300`    | `viewbox-clipping`, `text-bbox-overflow`                                                   |
| `diagram`      | Architecture & flow charts          | CSS variables preferred; `#hex` is `warn`                         | `<= 500`    | All 4 (`viewbox-clipping`, `text-bbox-overflow`, `element-collision`, `edge-crosses-text`) |
| `standalone`   | GitHub README / Camo / `<img>` SVGs | Explicit `#hex` allowed; `var(--*)` & `<foreignObject>` forbidden | `<= 500`    | `viewbox-clipping`, `text-bbox-overflow`                                                   |

## Explore Interactive Tools & Documentation

<DocsCardGrid>
  <DocsCard title="Live SVG Playground" description="Run all 20 real Miter rules, live DOM getBBox() probes, and autofix inside a script-free browser sandbox." href="/playground" icon="magnifier" />
  <DocsCard title="Animated SVG Icons" description="Browse 32 curated pure-SVG Lucide icons verified with zero mid-motion clipping and inspect MotionRecipe v1." href="/icons" icon="sun" />
  <DocsCard title="Curated SVG Showcase" description="Inspect 7 finished SVGs across diagram, illustration, standalone, and icon profiles with 0 errors and 0 warnings." href="/examples" icon="laptop" />
  <DocsCard title="20 Canonical Rules" description="Complete reference for Core (10), Motion (5), and Diagram & Rendered (5) rules plus profile severity overrides." href="/docs/rules" icon="open-book" />
</DocsCardGrid>
