<a href="https://miter.judexlabs.com">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/judexlabs/miter/release/.github/assets/hero-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/judexlabs/miter/release/.github/assets/hero-light.svg" />
    <img alt="Miter — Precision SVG and motion linter, Chrome getBBox() geometry inspector" src="https://raw.githubusercontent.com/judexlabs/miter/release/.github/assets/hero-light.svg" width="100%" />
  </picture>
</a>

<p align="center">
  <a href="https://miter.judexlabs.com">Overview</a> &#183;
  <a href="https://miter.judexlabs.com/icons">Animated Icons</a> &#183;
  <a href="https://miter.judexlabs.com/docs">Docs</a> &#183;
  <a href="https://miter.judexlabs.com/docs/rules">Rules</a> &#183;
  <a href="./INSTALL.md">MCP Setup</a>
</p>

## Quick Start

```bash
npx @judexlabs/miter check assets/**/*.svg
npx @judexlabs/miter fix assets/**/*.svg
npx @judexlabs/miter inspect assets/diagrams/arch.svg --json --render-png /tmp/arch.png
npx @judexlabs/miter animate assets/icons/bell.svg --preset shake --out /tmp/bell-animated.svg
npx @judexlabs/miter verify-motion /tmp/bell-animated.svg --frames 5 --filmstrip-png /tmp/bell-strip.png
```

Requires **Node.js `>=24.0.0`** (local Chrome/Chromium is discovered read-only for rendered checks or overridden via `MITER_CHROME_PATH`). See [`INSTALL.md`](./INSTALL.md) for Antigravity, Claude Code, Codex, and stdio MCP setup.

## Four Scenario Profiles

| Profile            | Use Case                       | Color Policy                               | Node Budget |
| :----------------- | :----------------------------- | :----------------------------------------- | :---------- |
| **`icon`**         | Inline UI icons                | `currentColor` / `var(--*)` (`#hex` error) | `<= 16`     |
| **`illustration`** | Inline layered scenes          | `var(--*)` (`#hex` error)                  | `<= 300`    |
| **`diagram`**      | Architecture & flow charts     | CSS vars preferred (`#hex` warn)           | `<= 500`    |
| **`standalone`**   | GitHub README / Camo / `<img>` | Explicit `#hex`; `var(--*)` forbidden      | `<= 500`    |

## Core Capabilities

- **Dual-layer geometry verification:** Combines millisecond static AST/CSS/path checks with real Chrome `getBBox()`, `getScreenCTM()`, and `getPointAtLength()` probes over Node 24 native WebSocket CDP — zero Playwright or Puppeteer dependency.
- **20 rules across 3 domains:** 10 Core static invariants, 5 Motion rules (incl. `prefers-reduced-motion`), and 5 Diagram/rendered checks catching clipping, overflow, collisions, and edge crossings.
- **Safe deterministic `--fix`:** Repairs missing `viewBox`, coordinate precision, `<defs>` ID collisions, `transform-box`, scoped reduced-motion CSS, and `non-scaling-stroke` without fabricating copy or tokens.
- **Pure-SVG motion engine (`@judexlabs/miter-motion`):** Zero-dependency, runtime-neutral `MotionRecipe` v1 protocol, analytic spring-to-CSS `linear(...)` solver, geometry fingerprinter, and 10 universal presets (`pop`, `draw`, `nudge-*`, `shake`, `stagger`, `spin`, `pulse`).
- **Curated animated icon pack (`@judexlabs/miter-lucide`):** Independent `MIT AND ISC` pack of 32 Miter-verified pure-SVG Lucide icons across 7 archetypes (tree-shakeable per-icon exports, raw `.svg` assets, and fingerprint auto-matching). Preview live at [miter.judexlabs.com/icons](https://miter.judexlabs.com/icons).
- **Agent-first Craft + Tool loop:** Compiles `specs/rules/**` into the `svg-craft` skill alongside `icon-motion`, the `miter` tool skill, and 7 stdio MCP tools (`miter_check`, `miter_fix`, `miter_inspect`, `miter_animate`, `miter_verify_motion`, `miter_explain_rule`, `miter_list_rules`).

## Documentation

| Topic                          | Link                                                                                                 |
| :----------------------------- | :--------------------------------------------------------------------------------------------------- |
| Quick start                    | [miter.judexlabs.com/docs/quick-start](https://miter.judexlabs.com/docs/quick-start)                 |
| Animated SVG icons gallery     | [miter.judexlabs.com/icons](https://miter.judexlabs.com/icons)                                       |
| SVG motion & icon packs        | [miter.judexlabs.com/docs/icon-motion](https://miter.judexlabs.com/docs/icon-motion)                 |
| Rule reference (20 rules)      | [miter.judexlabs.com/docs/rules](https://miter.judexlabs.com/docs/rules)                             |
| Profiles & `miter.json` config | [miter.judexlabs.com/docs/profiles-and-config](https://miter.judexlabs.com/docs/profiles-and-config) |
| Autofix & Chrome `inspect`     | [miter.judexlabs.com/docs/autofix-and-inspect](https://miter.judexlabs.com/docs/autofix-and-inspect) |
| CLI & output formats           | [miter.judexlabs.com/docs/cli-and-formats](https://miter.judexlabs.com/docs/cli-and-formats)         |
| MCP server & skills            | [miter.judexlabs.com/docs/mcp-and-skills](https://miter.judexlabs.com/docs/mcp-and-skills)           |

## License

Source code, schemas, CLI, renderer, motion engine, MCP server, and site source are **MIT** ([LICENSE](./LICENSE)). Specification prose and docs are **CC BY 4.0** ([LICENSE-DOCS](./LICENSE-DOCS)). Upstream Lucide icon geometry in `@judexlabs/miter-lucide` is **ISC** (Feather-derived subset **MIT**; see [packages/lucide/LICENSE](./packages/lucide/LICENSE)). Trademarks and SIL OFL-1.1 bundled fonts are covered in [NOTICE](./NOTICE).

---

<p align="center">
  Part of <a href="https://judexlabs.com"><strong>Judex Labs</strong></a> &#183;
  <a href="https://github.com/judexlabs">All Projects</a> &#183;
  <a href="https://judexlabs.com/docs">Docs</a> &#183;
  <a href="https://github.com/orgs/judexlabs/discussions">Discussions</a>
</p>
