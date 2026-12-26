# `@judexlabs/miter`

Precision SVG & motion linter, Chrome `getBBox()` geometry inspector, safe deterministic autofixer, and stdio MCP server.

Requires **Node.js `>=24.0.0`** (uses built-in `WebSocket` for CDP communication). Local Google Chrome / Chromium is optional for static checks and required for `miter inspect` and `--rendered` checks (read-only discovery; Miter never downloads Chromium).

## Quick Start

### CLI

```bash
# Audit SVG files across static + optional Chrome rendered rules
npx @judexlabs/miter check assets/**/*.svg

# Audit GitHub README / Camo-safe standalone SVGs
npx @judexlabs/miter check --profile standalone profile/assets/*.svg

# Apply safe deterministic autofixes (use --dry-run to preview)
npx @judexlabs/miter fix assets/icons/*.svg

# Inspect rendered getBBox() geometry in viewBox user units
npx @judexlabs/miter inspect assets/diagrams/arch.svg --json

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

Exposes 5 tools: `miter_check`, `miter_fix` (defaults `write: false` for file paths), `miter_inspect`, `miter_explain_rule`, and `miter_list_rules`.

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
