# Changelog

All notable changes to Miter (`@judexlabs/miter`, `@judexlabs/miter-motion`, `@judexlabs/miter-lucide`, `plugins/miter`, and `apps/site`) are documented in this file.

## [0.1.1] - 2026-12-27

### Fixed

- **SVG adjacent-decimal path normalization (`@judexlabs/miter-motion`):** Preserve separating whitespace in `normalizeGeometricValue()` when consecutive numeric tokens lack an intervening delimiter and the rounded value does not start with `+` or `-` (preventing Lucide's `volume-2` arc `.997.413` from collapsing into `10.41` and fixing missing separators in `copy`, `folder-open`, `heart`, `pen-line`, and `star`).
- **Curated Lucide pack (`@judexlabs/miter-lucide`):** Rebuilt compiled `.svg` assets, `manifest.json`, and updated `geometryHash` entries for the 6 affected icons against `lucide-static@1.96.0`, with exact `svg-pathdata` command-count parity verified across all 32 icons.
- **CI Chrome test stability:** Split `scripts/verify-lucide-motion.test.ts` into 32 per-icon tests sharing one warm `BrowserSession` and serialized the `specs` Vitest project (`fileParallelism: false`) to reduce Chrome startup contention.

## [0.1.0] - 2026-12-27

### Added

- **Single-source spec pipeline (`scripts/build-specs.ts`):** Canonical Markdown + YAML frontmatter specs and mandatory `pass`/`fail` fixtures for all 20 rules, compiled deterministically to `specs/dist/catalog.json` and the `agentskills.io`-compliant `svg-craft` Craft Skill (`--check` drift verification).
- **Zero-browser static engine (`@judexlabs/miter-core`):** AST (`htmlparser2`/`domhandler`), CSS (`css-tree`), and path (`svg-pathdata`) verification across 4 profiles (`icon`, `illustration`, `diagram`, `standalone`) with 16 static rules (10 core, 5 motion, 1 diagram) and safe deterministic `--fix` (`require-viewbox`, `coordinate-precision`, `defs-id-collision`, `require-transform-box`, scoped CSS `require-reduced-motion`, `non-scaling-stroke`).
- **Pure-SVG motion engine (`@judexlabs/miter-motion`):** Zero-dependency `MotionRecipe` v1 protocol, analytic damped-harmonic-oscillator spring-to-CSS `linear(...)` solver, 10 universal presets (`pop`, `draw`, `nudge-right`, `nudge-left`, `nudge-up`, `nudge-down`, `shake`, `stagger`, `spin`, `pulse`), 2-decimal normalized pure-JS SHA-256 geometry fingerprinter, and idempotent Miter-compliant pure-SVG compiler.
- **Curated Lucide animated icon pack (`@judexlabs/miter-lucide`):** 32 curated recipes across 7 archetypes compiled deterministically from pinned `lucide-static@1.96.0` via `scripts/build-lucide.ts` (with hash-drift and static `icon` rule gates), exposing tree-shakeable per-icon modules, raw `.svg` assets, `manifest.json`, and fingerprint-based `animateLucideSvg` matching.
- **Native Node 24 CDP renderer probe & motion verifier (`@judexlabs/miter-renderer`):** Read-only Chrome/Chromium discovery, isolated offline CDP sandbox blocking outbound network requests, `image/svg+xml` (`standalone`) vs. neutral HTML (`icon`/`illustration`/`diagram`) mounting, 4 CTM-normalized `getBBox()`/`getPointAtLength()` geometry rules, `inspectSvg` with optional PNG capture, and multi-frame Web Animations scrubbing (`MTR-MOTION-001`, `MTR-MOTION-002`, `MTR-MOTION-003`) with CSS-grid contact-sheet filmstrip PNG export.
- **CLI & stdio MCP (`@judexlabs/miter`):** Icon-pack-agnostic CLI with 7 subcommands (`check`, `fix`, `inspect`, `explain`, `animate`, `verify-motion`, `mcp`), dynamic `--pack` resolution, Compact / JSON v1 / SARIF 2.1.0 formatters, and 7 MCP tools (`miter_check`, `miter_fix` with safe `write: false` default, `miter_inspect`, `miter_explain_rule`, `miter_list_rules`, `miter_animate`, `miter_verify_motion`).
- **Multi-harness plugin (`plugins/miter`):** Manifests for Antigravity, Claude Code, Codex, and generic `mcpServers`, concise `rules/AGENTS.md`, `miter` Tool Skill, compiled `svg-craft` Craft Skill, `icon-motion` Craft Skill, and CI verification workflow.
- **Product & Docs site (`apps/site` for `miter.judexlabs.com`):** Bilingual (`en` + `zh-cn`) documentation, interactive `/icons` and `/zh-cn/icons` gallery backed by the canonical Lucide manifest, live browser SVG motion playground powered by `@judexlabs/miter-motion`, and bilingual `/docs/icon-motion` guide.
