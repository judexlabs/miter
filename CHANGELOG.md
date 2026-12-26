# Changelog

All notable changes to Miter (`@judexlabs/miter` and `plugins/miter`) are documented in this file.

## [0.1.0] - 2026-12-26

### Added

- **Single-source spec pipeline (`scripts/build-specs.ts`):** Canonical Markdown + YAML frontmatter specs and mandatory `pass`/`fail` fixtures for all 20 rules, compiled deterministically to `specs/dist/catalog.json` and the `agentskills.io`-compliant `svg-craft` Craft Skill (`--check` drift verification).
- **Zero-browser static engine (`@judexlabs/miter-core`):** AST (`htmlparser2`/`domhandler`), CSS (`css-tree`), and path (`svg-pathdata`) verification across 4 profiles (`icon`, `illustration`, `diagram`, `standalone`) with 16 static rules (10 core, 5 motion, 1 diagram) and safe deterministic `--fix` (`require-viewbox`, `coordinate-precision`, `defs-id-collision`, `require-transform-box`, scoped CSS `require-reduced-motion`, `non-scaling-stroke`).
- **Native Node 24 CDP renderer probe (`@judexlabs/miter-renderer`):** Read-only Chrome/Chromium discovery, isolated offline CDP sandbox blocking outbound network requests, `image/svg+xml` (`standalone`) vs. neutral HTML (`icon`/`illustration`/`diagram`) mounting, 4 CTM-normalized `getBBox()`/`getPointAtLength()` geometry rules, and `inspectSvg` with optional PNG capture.
- **CLI & stdio MCP (`@judexlabs/miter`):** `check`, `fix`, `inspect`, `explain`, and `mcp` subcommands; Compact, JSON v1, and SARIF 2.1.0 formatters; and 5 MCP tools (`miter_check`, `miter_fix` with safe `write: false` default, `miter_inspect`, `miter_explain_rule`, `miter_list_rules`).
- **Multi-harness plugin (`plugins/miter`):** Manifests for Antigravity, Claude Code, Codex, and generic `mcpServers`, concise `rules/AGENTS.md`, `miter` Tool Skill, compiled `svg-craft` Craft Skill, and CI verification workflow.
