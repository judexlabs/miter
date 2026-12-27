# `@judexlabs/miter`

Precision SVG & motion linter, Chrome `getBBox()` geometry inspector, pure-SVG motion compiler & multi-frame verifier, safe deterministic autofixer, and stdio MCP server.

Requires **Node.js `>=24.0.0`** (uses built-in `WebSocket` for CDP communication). Local Google Chrome / Chromium is optional for static checks and required for `miter inspect`, `miter verify-motion`, and `--rendered` checks (read-only discovery; Miter never downloads Chromium).

## Quick Start

### CLI

7 subcommands: `check`, `fix`, `inspect`, `explain`, `animate`, `verify-motion`, and `mcp`.

```bash
# Audit SVG files across static + optional Chrome rendered rules
npx @judexlabs/miter check assets/**/*.svg

# Audit GitHub README / Camo-safe standalone SVGs
npx @judexlabs/miter check --profile standalone profile/assets/*.svg

# Apply safe deterministic autofixes (use --dry-run to preview)
npx @judexlabs/miter fix assets/icons/*.svg

# Inspect rendered getBBox() geometry in viewBox user units
npx @judexlabs/miter inspect assets/diagrams/arch.svg --json

# Animate a static SVG with a preset or an optional installed icon pack
npx @judexlabs/miter animate assets/icons/bell.svg --preset pop --trigger hover
npx @judexlabs/miter animate --pack lucide --icon bell

# Verify multi-frame SVG motion in headless Chrome and capture a filmstrip PNG
npx @judexlabs/miter verify-motion assets/icons/bell.svg --filmstrip-png /tmp/bell.png

# Explain any rule (Why / Implement & Fix / Do NOT)
npx @judexlabs/miter explain miter/motion/require-transform-box
```

### Stdio MCP Server

```json
{
  "mcpServers": {
    "miter": {
      "command": "npx",
      "args": ["-y", "@judexlabs/miter", "mcp"]
    }
  }
}
```

Exposes 7 tools: `miter_check`, `miter_fix` (defaults `write: false` for file paths), `miter_inspect`, `miter_explain_rule`, `miter_list_rules`, `miter_animate`, and `miter_verify_motion`.

Bundled agent skills: `miter`, `svg-craft`, and `icon-motion`.

## Agent Plugin Installation

- **Antigravity:**
  ```bash
  agy plugin install https://github.com/judexlabs/miter/tree/release/plugins/miter
  ```
- **Claude Code:**
  ```text
  /plugin marketplace add judexlabs/miter
  /plugin install miter@miter
  ```
- **Codex:**
  ```bash
  codex plugin marketplace add judexlabs/miter
  codex plugin add miter@miter
  ```

For full documentation, configuration (`miter.json`), and troubleshooting, see [`README.md`](https://github.com/judexlabs/miter/blob/release/README.md) and [`INSTALL.md`](https://github.com/judexlabs/miter/blob/release/INSTALL.md).

## Licensing

- Software, schemas, CLI, renderer probe, and MCP server: **MIT** (`LICENSE`).
- Compiled rule catalog prose: **CC BY 4.0** (`LICENSE-DOCS`).
- Brand marks and trademarks: **All Rights Reserved** (`NOTICE`).
