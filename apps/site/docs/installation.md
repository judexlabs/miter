---
title: Installation
description: Install Miter CLI, stdio MCP server, and agent skills for Antigravity, Claude Code, Codex, generic mcpServers clients, or from a local checkout.
---

Miter requires **Node.js `>=24.0.0`** (for native `WebSocket` CDP support without Playwright or Puppeteer). A local **Google Chrome / Chromium** binary is optional for static checks and required for `miter inspect` and rendered geometry audits.

## Chrome / Chromium Discovery

Miter discovers browsers strictly read-only and never downloads Chromium:

1. Explicit `chromePath` option (API) or `MITER_CHROME_PATH` environment variable.
2. Standard OS Chrome / Chromium paths:
   - **macOS:** `/Applications/Google Chrome.app/...`, Chrome Canary, `/Applications/Chromium.app/...`, and `~/Applications/` equivalents.
   - **Linux:** `/usr/bin/google-chrome`, `google-chrome-stable`, `chromium`, `chromium-browser`, `/snap/bin/chromium`, `/opt/google/chrome/chrome`.
   - **Windows:** `Google\Chrome\Application\chrome.exe` and `Chromium\Application\chrome.exe` under `LOCALAPPDATA`, `PROGRAMFILES`, and `PROGRAMFILES(X86)`.
3. Existing local Playwright Chromium cache (`PLAYWRIGHT_BROWSERS_PATH` if set and not `0`, `~/Library/Caches/ms-playwright`, `$XDG_CACHE_HOME/ms-playwright` / `~/.cache/ms-playwright`, or `%LOCALAPPDATA%\ms-playwright`).

If a binary lives in a non-standard directory, export `MITER_CHROME_PATH`:

```bash
export MITER_CHROME_PATH="/path/to/chromium"
```

::: info Explicit path validation
When `MITER_CHROME_PATH` is set (or `chromePath` is passed), Miter validates that it points to an executable file and fails immediately with `MTR-ENV-001` instead of silently falling back to another browser.
:::

## Install by Agent Harness

<DocsTabs :items='[{"value":"antigravity","label":"Antigravity"},{"value":"claude-code","label":"Claude Code"},{"value":"codex","label":"Codex"},{"value":"npx","label":"npx / Other"}]'>
  <DocsTabItem value="antigravity">

Install the Miter plugin directly from the repository release branch:

```bash
agy plugin install https://github.com/judexlabs/miter/tree/release/plugins/miter
```

</DocsTabItem>
  <DocsTabItem value="claude-code">

Run inside Claude Code to add the marketplace and install both skills (`svg-craft` and `miter`) with the stdio MCP server configuration:

```text
/plugin marketplace add judexlabs/miter
/plugin install miter@miter
```

</DocsTabItem>
  <DocsTabItem value="codex">

Add the marketplace and install the Miter plugin:

```bash
codex plugin marketplace add judexlabs/miter
codex plugin add miter@miter
```

</DocsTabItem>
  <DocsTabItem value="npx">

For Cursor, Windsurf, OpenCode, Gemini CLI, or any MCP-compatible client:

1. Install both skills:

   ```bash
   npx -y skills add https://github.com/judexlabs/miter/tree/release/plugins/miter --skill svg-craft --skill miter
   ```

   If your `skills` CLI version does not support `tree/` subpaths, use the full-depth fallback:

   ```bash
   npx -y skills add judexlabs/miter --full-depth --skill svg-craft --skill miter
   ```

2. Register the stdio MCP server in your harness `mcpServers` config:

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

</DocsTabItem>
</DocsTabs>

## Local Checkout Fallback

Use this fallback whenever `@judexlabs/miter` is not yet published on npm or when running unreleased changes from a local repository clone.

<DocsSteps>

1. Clone the repository and build all workspace packages:

   ```bash
   git clone https://github.com/judexlabs/miter.git
   cd miter
   pnpm install
   pnpm build
   ```

2. Point your MCP client configuration to the built CLI entrypoint `<repo-root>/packages/cli/dist/cli.js`:

   ```json
   {
     "mcpServers": {
       "miter": {
         "command": "node",
         "args": ["<repo-root>/packages/cli/dist/cli.js", "mcp"]
       }
     }
   }
   ```

3. Run the CLI directly against local SVG files:

   ```bash
   node packages/cli/dist/cli.js check assets/**/*.svg
   ```

</DocsSteps>

## Verify Your Setup

After restarting or reloading your harness, call `miter_list_rules` and confirm all <UpstreamCount source="miter" metric="rules" /> rules are returned (`10` core, `5` motion, `5` diagram). Run a smoke check on an inline SVG via `miter_check`:

```svg
<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  <path d="M4 12h16" stroke="currentColor" stroke-width="2" />
</svg>
```

The standalone installer guide is also maintained at [INSTALL.md](https://github.com/judexlabs/miter/blob/release/INSTALL.md).
