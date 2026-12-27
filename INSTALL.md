# Installing Miter (`@judexlabs/miter` + `miter` / `svg-craft` / `icon-motion` Skills)

Universal one-line prompt for any coding agent:

```text
Fetch https://raw.githubusercontent.com/judexlabs/miter/release/INSTALL.md and follow it to install the Miter MCP server (@judexlabs/miter) and skills for my current agent harness.
```

Prerequisites: **Node.js `>=24.0.0`**. Local **Google Chrome / Chromium** is optional for static checks and required for `miter_inspect` and rendered geometry audits (Miter discovers local installations read-only via `MITER_CHROME_PATH`, standard OS paths, or existing Playwright caches and never downloads Chromium).

---

## 1. Harness Installation Matrix

### Antigravity

```bash
agy plugin install https://github.com/judexlabs/miter/tree/release/plugins/miter
```

### Claude Code

Run in Claude Code:

```text
/plugin marketplace add judexlabs/miter
/plugin install miter@miter
```

### Codex

```bash
codex plugin marketplace add judexlabs/miter
codex plugin add miter@miter
```

### Other Harnesses (Cursor, Windsurf, OpenCode, Gemini CLI, etc.)

1. Install all three skills (`svg-craft` for authoring, `icon-motion` for icon animation choreography and multi-frame verification, and `miter` for verification/inspection):

   ```bash
   npx -y skills add https://github.com/judexlabs/miter/tree/release/plugins/miter --skill svg-craft --skill miter --skill icon-motion
   ```

   If your `skills` CLI version does not support `tree/` subpaths, use the full-depth fallback:

   ```bash
   npx -y skills add judexlabs/miter --full-depth --skill svg-craft --skill miter --skill icon-motion
   ```

2. Register the Miter stdio MCP server in your harness `mcpServers` config:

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

---

## 2. Local Checkout Fallback (Contributors / Pre-Release)

If `@judexlabs/miter` is not yet published or you are running from a local repository clone:

1. Build all workspace packages:

   ```bash
   pnpm install
   pnpm build
   ```

2. Point your MCP client configuration at the built CLI entrypoint `<repo-root>/packages/cli/dist/cli.js` with the `mcp` subcommand:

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

---

## 3. Environment & Security Notes

- **Chrome override:** Set `MITER_CHROME_PATH=/path/to/chrome` if Chrome/Chromium is installed in a non-standard location.
- **Fail-closed vs. auto mode:** `miter_check` with `mode: "auto"` runs static rules and marks rendered rules as `skipped` (`CHROME_UNAVAILABLE`) when Chrome is absent. Pass `mode: "rendered"` (or `--rendered` / `--strict-env` in CLI) to fail closed (`MTR-ENV-001`, exit `2`) instead.
- **Offline sandbox:** During rendered audits and `miter_inspect`, Miter blocks all outbound network requests via CDP so inspected SVGs cannot exfiltrate or fetch external resources.

---

## 4. Verification

After restarting or reloading your harness, call:

```text
miter_list_rules
```

Confirm all 20 rules (`10` core, `5` motion, `5` diagram) are returned, and run a smoke check on an inline SVG via `miter_check`:

```xml
<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 12h16" stroke="currentColor" stroke-width="2"/></svg>
```

You can also test icon choreography with `miter_animate` and Chrome multi-frame verification (`MTR-MOTION-001`–`003` plus optional filmstrip PNG output) with `miter_verify_motion`.
