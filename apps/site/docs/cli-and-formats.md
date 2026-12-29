---
title: CLI & Output Formats
description: Complete reference for all 7 Miter CLI subcommands, flags, exit codes, Compact output, JSON v1 schema, and SARIF 2.1.0 reporting.
---

The `miter` binary (`@judexlabs/miter`) exposes seven subcommands plus `-h`/`--help` and `-v`/`--version`.

## Subcommands

```text
miter check <paths...> [options]
miter fix <paths...> [options]
miter inspect <file> [options]
miter animate [file] [options]
miter verify-motion <file> [options]
miter explain <rule-id>
miter mcp
```

- `check` — Audits one or more SVG files/globs (or directories) without modifying disk.
- `fix` — Applies the 6 safe deterministic autofixes, writes atomically unless `--dry-run` is passed, and immediately re-audits the resulting source. If rendered checks are blocked by `MTR-ENV-001`, `fix` skips writing to disk.
- `inspect` — Launches local Chrome/Chromium, prints normalized `viewBox` user-unit geometry, `<defs>` IDs, and resolved fonts, and optionally saves a PNG screenshot.
- `animate` — Compiles a pure-SVG animation from a universal preset, `MotionRecipe` v1 JSON, or user-installed `@judexlabs/miter-<pack>` icon pack (`--pack` + `--icon`), then checks static icon compliance.
- `verify-motion` — Scrubs CSS Web Animations in local Chrome to detect missing animations (`MTR-MOTION-001`), mid-motion `viewBox` clipping (`MTR-MOTION-002`), and no-op keyframes (`MTR-MOTION-003`), with optional `--filmstrip-png`.
- `explain` — Prints the compiled rule catalog entry (`Summary`, `Why`, `Implement & Fix`, `Do NOT`, `Standards`).
- `mcp` — Starts the 7-tool stdio MCP server.

## Flags

Flags accept both `--flag value` and `--flag=value` forms. Use `--` to terminate option parsing before positional paths starting with `-`.

| Flag                     | Commands                                   | Description                                                                                                                                       |
| ------------------------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--profile <name>`       | `check`, `fix`, `inspect`                  | Override profile: `icon`, `illustration`, `diagram`, or `standalone`.                                                                             |
| `--static-only`          | `check`, `fix`                             | Run static AST/CSS/path rules only; skip browser discovery and mark rendered rules skipped (`STATIC_ONLY`). Cannot be combined with `--rendered`. |
| `--rendered`             | `check`, `fix`                             | Require rendered Chrome checks and fail closed with `MTR-ENV-001` (exit `2`) when Chrome is unavailable. Cannot be combined with `--static-only`. |
| `--strict-env`           | `check`, `fix`                             | Fail closed with `MTR-ENV-001` (exit `2`) if Chrome is unavailable during `auto` mode.                                                            |
| `--format <fmt>`         | `check`, `fix`                             | Output format: `compact` (default), `json`, or `sarif`.                                                                                           |
| `--config <path>`        | `check`, `fix`, `inspect`                  | Path to a `miter.json` configuration file.                                                                                                        |
| `--max-warnings <n>`     | `check`, `fix`                             | Non-negative integer warning threshold. Exceeding `n` warnings returns exit code `1`.                                                             |
| `--dry-run`              | `fix`                                      | Compute and report safe autofixes without writing files.                                                                                          |
| `--json`                 | `inspect`                                  | Emit JSON v1 geometry report to stdout.                                                                                                           |
| `--render-png <out.png>` | `inspect`                                  | Capture a PNG screenshot at the SVG's natural size (device scale factor `1`) and write to `<out.png>`.                                            |
| `-h`, `--help`           | root, `check`, `fix`, `inspect`, `explain` | Show usage text and exit `0`. (`mcp` ignores CLI arguments and starts the stdio server directly.)                                                 |
| `-v`, `--version`        | root                                       | Print package version and exit `0`.                                                                                                               |

## Exit Codes

| Code | Meaning                                                                                                                                                                                                   |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0`  | Pass — zero fatal errors, zero rule errors, and warnings within `--max-warnings` (if specified).                                                                                                          |
| `1`  | Lint failure — one or more rule errors, or warning count exceeded `--max-warnings`.                                                                                                                       |
| `2`  | Fatal / operational error — unknown command or option, invalid flag value, unreadable/invalid `miter.json`, `MTR-PARSE-001`, unknown `rule-id` in `explain`, write failure, or fail-closed `MTR-ENV-001`. |

## Output Formats

### Compact (Default)

Single-line findings sorted by line, column, and rule ID, followed by skipped rules (`STATIC_ONLY` or `CHROME_UNAVAILABLE`) and a summary count:

```text
assets/diagrams/pipeline.svg:14:5 error miter/motion/require-transform-box (path.spinner) Missing transform-box declaration on animated SVG element.
assets/diagrams/pipeline.svg:28:3 error miter/diagram/text-bbox-overflow (text#worker-label) Rendered <text> overflows host container <rect#worker-box> by 6.4 user units.
1 file(s), 2 error(s), 0 warning(s), 0 info(s)
```

In `fix` with `--format compact`, changed files are prefixed with `Fixed <file> (applied: ...)` or `Would fix <file> (applied: ...)`.

### JSON v1 (`--format json`)

Structured JSON payload containing `schemaVersion: 1`, `verdicts`, `fatal`, `summary`, and optional `environment`:

```json
{
  "schemaVersion": 1,
  "verdicts": [
    {
      "file": "assets/diagrams/pipeline.svg",
      "profile": "diagram",
      "profileSource": "inferred",
      "diagnostics": [],
      "skipped": []
    }
  ],
  "fatal": [],
  "summary": { "errors": 0, "warnings": 0, "infos": 0 },
  "environment": { "chromeAvailable": true }
}
```

### SARIF 2.1.0 (`--format sarif`)

Emits a SARIF 2.1.0 document (`https://json.schemastore.org/sarif-2.1.0.json`) suitable for GitHub Code Scanning:

- Populates `runs[0].tool.driver.name` (`"miter"`), `informationUri` (`"https://judexlabs.com"`), and the full catalog of rule definitions (plus `MTR-PARSE-001` / `MTR-ENV-001` when present).
- Maps `error` → `"error"`, `warn` → `"warning"`, and `info` → `"note"`.
- Preserves normalized POSIX artifact URIs, 1-indexed `startLine`/`startColumn`, `selector`, `evidence`, `why`, `fix`, and `doNot` inside `result.properties`.
