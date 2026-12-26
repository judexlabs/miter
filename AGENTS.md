# AGENTS.md — Miter

## Visibility & Dual Licensing

`judexlabs/miter` is a **PUBLIC, dual-licensed** repository hosted on default branch `release`. Every tracked file, comment, test fixture, and commit message is publicly visible.

- **Source code, schemas, CLI, renderer, MCP server, plugins, site source, & tooling:** MIT License (`MIT`, see `LICENSE`).
- **Specification prose & documentation under `specs/` and `apps/site/src/content/docs/**`:** Creative Commons Attribution 4.0 International (`CC BY 4.0`, see `LICENSE-DOCS`).
- **Trademarks, brand assets, & self-hosted fonts:** **All Rights Reserved** for marks/assets; `Inter` and `JetBrains Mono` variable fonts are licensed under `SIL OFL-1.1` (see `NOTICE`).

## Repository Layout

- `packages/core` (`@judexlabs/miter-core`, `"private": true`) — zero-browser AST/CSS/path parsing, 20 rule implementations, safe `--fix`, and embedded compiled catalog.
- `packages/renderer` (`@judexlabs/miter-renderer`, `"private": true`) — Node 24+ native WebSocket CDP driver for local Chrome/Chromium, real `getBBox()`/`getScreenCTM()`/`getPointAtLength()` geometry probes, and PNG capture.
- `packages/cli` (`@judexlabs/miter`) — single published npm package bundling `core` and `renderer` (`miter` CLI + stdio MCP server).
- `specs/rules/{core,motion,diagram}/*.md` — canonical rule source of truth (YAML frontmatter + ordered H2 sections).
- `specs/fixtures/{core,motion,diagram}/<slug>/` — mandatory `pass*.svg` and `fail*.svg` fixtures for every active rule.
- `specs/dist/catalog.json` — deterministic compiled rule catalog (generated; never hand-edit).
- `plugins/miter/skills/svg-craft/` — generated `agentskills.io` Craft Skill compiled from `specs/` (never hand-edit).
- `apps/site` (`@judexlabs/miter-site`, `"private": true`) — standalone bilingual product and documentation site for `miter.judexlabs.com` (Cloudflare Worker `judexlabs-miter`), reading same-repo `specs/dist/catalog.json` and `packages/cli/package.json`.
- `scripts/build-specs.ts` — zero-dependency spec validator & compiler (`node scripts/build-specs.ts [--check]`).

## Public Hygiene & Security Boundaries

- **Strictly self-contained:** never add relative `file:../` dependencies, sibling workspace overrides, or references to private repositories or internal domains.
- **No secrets or machine paths:** never commit API keys, tokens, `.env*` files (except `.env.example`), pairing configs, or local absolute filesystem paths.
- **No generated-artifact drift:** never hand-edit `specs/dist/catalog.json` or `plugins/miter/skills/svg-craft/**`; edit `specs/rules/**` and run `node scripts/build-specs.ts`.
- **Keep modules concise:** follow `@judexlabs/remand-lint/oxlint/all` (`max-exports-per-module <= 6`, modules `< 500` lines), import test helpers from `'vite-plus/test'`, and use zero test doubles (`vi.fn`, `vi.spyOn`, `vi.mock`).
- **Pre-commit / pre-push review:** inspect `git status` and `git diff` (ensure `.superpowers/` and `docs/superpowers/` are never committed) before committing or pushing.

## Development & Verification

Prerequisites: Node.js `>=24.0.0` and `pnpm@12.30.1`.

```bash
pnpm install
pnpm specs:build
pnpm specs:check
pnpm lint
pnpm format
pnpm test
pnpm build
pnpm check
pnpm site:dev
pnpm site:build
pnpm site:check
pnpm site:test
pnpm site:preview
```

### Product & Docs Site (`apps/site`)

- `apps/site` uses a standalone bundler `apps/site/tsconfig.json` (`"moduleResolution": "Bundler"`, `"paths": { "@/*": ["./src/*"] }`) and is excluded from root `vite.config.ts` so root `pnpm lint` stays scoped to `packages/**` and `scripts/**`.
- **Cloudflare Workers Git Build settings** (`judexlabs-miter`):
  - Root directory: `/`
  - Build command: `pnpm site:build`
  - Deploy command: `pnpm --filter @judexlabs/miter-site exec wrangler deploy`
  - Custom domain: `miter.judexlabs.com`
  - Watch paths: `apps/site/*`, `specs/dist/catalog.json`, `packages/cli/package.json`, `pnpm-lock.yaml`
