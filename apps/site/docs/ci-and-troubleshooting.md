---
title: CI & Troubleshooting
description: Run Miter in GitHub Actions with SARIF 2.1.0 Code Scanning, handle MTR-ENV-001 and MTR-PARSE-001, and understand Miter's offline CDP sandbox.
---

Miter integrates cleanly into CI pipelines with deterministic exit codes (`0`/`1`/`2`), SARIF 2.1.0 output for GitHub Code Scanning, and fail-closed Chrome enforcement (`--rendered` / `--strict-env`).

## GitHub Actions + SARIF 2.1.0

Use `--format sarif` with `github/codeql-action/upload-sarif` to surface findings inline on pull requests. Pass `--rendered` when a Chromium binary is installed in the runner (or `--static-only` for a fast zero-browser static job):

```yaml
name: SVG Audit
on:
  pull_request:
  push:
    branches: [release]

permissions:
  contents: read
  security-events: write

jobs:
  miter:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '24'
      - name: Run Miter rendered audit
        run: npx @judexlabs/miter check --rendered --format sarif assets/**/*.svg > miter.sarif
      - name: Upload SARIF to GitHub Code Scanning
        if: always()
        uses: github/codeql-action/upload-sarif@v3
        with:
          sarif_file: miter.sarif
```

::: info Pre-release CI checkout
Before `@judexlabs/miter` is published on npm, run the built CLI from a checkout (`node packages/cli/dist/cli.js check ...`) or invoke the workspace script in your fork.
:::

## Fail-Closed Modes: `--rendered` and `--strict-env`

By default (`auto` mode), if no local Chrome or Chromium binary is found, Miter completes all 16 static rules and records the 4 rendered rules as `skipped` (`CHROME_UNAVAILABLE`), returning exit `0` if static checks pass.

In CI where visual geometry regressions must block merges:

- Pass `--rendered` to require Chrome and emit `MTR-ENV-001` (exit `2`) if unavailable.
- Pass `--strict-env` alongside `auto` mode to enforce the same fail-closed `MTR-ENV-001` behavior.
- In MCP, pass `mode: "rendered"` to `miter_check` or `miter_fix`.

When Chrome is present but a specific file has zero active rendered rules (for example, all rendered rules are disabled via `miter.json`), Miter avoids spawning Chrome unnecessarily.

## Offline CDP Sandbox

Every headless Chrome session launched by Miter isolates inspected SVGs completely:

- Enables CDP `Network` interception and blocks outbound URL schemes: `http://*`, `https://*`, `ws://*`, `wss://*`, `ftp://*`, and `file://*`.
- Uses a fresh temporary `userDataDir` (`miter-chrome-*`) removed on exit, `SIGINT`, `SIGTERM`, or close.
- Mounts `standalone` SVGs directly as `image/svg+xml` (matching `<img>` / GitHub Camo isolation) and inline web profiles inside a neutral HTML document.
- Waits for `document.fonts.ready` before measuring `getBBox()` and `getScreenCTM()`.

## Troubleshooting

### `MTR-ENV-001`: No Chrome/Chromium executable found

- Verify a supported binary exists at a standard OS location or inside an existing Playwright Chromium cache.
- Set `MITER_CHROME_PATH=/path/to/chrome` to point at a custom binary. Remember that an invalid `MITER_CHROME_PATH` fails immediately instead of falling back.
- Confirm the file has executable permissions (`chmod +x` on macOS/Linux).
- If you only need static AST/CSS/path checks, pass `--static-only`.

### `MTR-PARSE-001`: Fatal SVG/XML parse error

- Confirm the file contains a valid root `<svg>` element and well-formed XML/SVG markup.
- `MTR-PARSE-001` always returns exit code `2` and skips rendered probing for that file.

### Unexpected `standalone` rule failures

- Remember heuristic inference never chooses `standalone`. Add `data-miter-profile="standalone"` to the root `<svg>`, match its path in `miter.json`, or pass `--profile standalone`.
- In `standalone` SVGs, replace CSS custom properties (`var(--*)`) with explicit `#hex` fills and remove `<foreignObject>`.

### Rendered font metrics differ between machines

- `miter inspect --json` prints `resolvedFonts` showing the actual font families Chrome used during layout.
- Ensure CI runners install the same fallback fonts as production or give diagram text boxes comfortable inner padding (at least `2` user units on every side, aligned to an 8px grid).
