# AGENTS.md — Miter

## Visibility & Dual Licensing

`judexlabs/miter` is a **PUBLIC, dual-licensed** repository hosted on default branch `release`. Every tracked file, comment, test fixture, and commit message is publicly visible.

- **Source code, schemas, CLI, renderer, MCP server, plugins, site source, & tooling:** MIT License (`MIT`, see `LICENSE`).
- **Specification prose & documentation under `specs/`, `apps/site/docs/**`, and `apps/site/zh-cn/docs/**`:** Creative Commons Attribution 4.0 International (`CC BY 4.0`, see `LICENSE-DOCS`).
- **Trademarks, brand assets, & self-hosted fonts:** **All Rights Reserved** for marks/assets; `Inter` and `JetBrains Mono` variable fonts are licensed under `SIL OFL-1.1` (see `NOTICE`).

## Repository Layout

- `packages/core` (`@judexlabs/miter-core`, `"private": true`) — zero-browser AST/CSS/path parsing, 20 rule implementations, safe `--fix`, and embedded compiled catalog.
- `packages/renderer` (`@judexlabs/miter-renderer`, `"private": true`) — Node 24+ native WebSocket CDP driver for local Chrome/Chromium, real `getBBox()`/`getScreenCTM()`/`getPointAtLength()` geometry probes, multi-frame Web Animations verifier (`motion-verify.ts`), and PNG / filmstrip capture.
- `packages/motion` (`@judexlabs/miter-motion`, public) — zero-dependency, runtime-neutral declarative `MotionRecipe` v1 protocol, analytic spring-to-CSS `linear(...)` solver, geometry fingerprinter, 10 universal presets, and pure-SVG animation compiler.
- `packages/lucide` (`@judexlabs/miter-lucide`, public, `MIT AND ISC`) — standalone curated pure-SVG animated Lucide icon pack (32 verified icons across 7 archetypes), compiled from pinned `lucide-static` devDependency via `scripts/build-lucide.ts`.
- `packages/cli` (`@judexlabs/miter`, public) — icon-pack-agnostic published npm package bundling `core`, `renderer`, and `motion` (`miter` CLI with 7 subcommands + 7-tool stdio MCP server; resolves optional `@judexlabs/miter-<pack>` packages dynamically via `--pack`).
- `specs/rules/{core,motion,diagram}/*.md` — canonical rule source of truth (YAML frontmatter + ordered H2 sections).
- `specs/fixtures/{core,motion,diagram}/<slug>/` — mandatory `pass*.svg` and `fail*.svg` fixtures for every active rule.
- `specs/dist/catalog.json` — deterministic compiled rule catalog (generated; never hand-edit).
- `plugins/miter/skills/svg-craft/` — generated `agentskills.io` Craft Skill compiled from `specs/` (never hand-edit).
- `plugins/miter/skills/icon-motion/` — AI choreography & multi-frame Chrome verification Craft Skill.
- `apps/site` (`@judexlabs/miter-site`, `"private": true`) — standalone bilingual (`en` + `zh-cn`) VitePress 2.0 static product, docs, `/icons`, `/examples`, and `/playground` site for `miter.judexlabs.com` (Vue 3 SFCs + utilities-only Tailwind CSS v4 with zero Preflight, neutral OKLCH tokens, local CJK/Latin search, and generated `llms.txt` / `llms-full.txt` / `sitemap.xml`, deployed as pure Cloudflare Workers Static Assets on Worker `judexlabs-miter`), reading same-repo `specs/dist/catalog.json`, `examples/dist/manifest.json`, `packages/lucide/src/generated/manifest.json`, and workspace `@judexlabs/miter-core`, `@judexlabs/miter-renderer/browser`, and `@judexlabs/miter-motion`. Bilingual doc prose lives in `apps/site/docs/**` and `apps/site/zh-cn/docs/**` (`CC BY 4.0`).
- `scripts/build-specs.ts` — zero-dependency spec validator & compiler (`node scripts/build-specs.ts [--check]`).
- `scripts/build-lucide.ts` — deterministic Lucide recipe compiler, hash-drift guard, and static `icon` rule gate (`node scripts/build-lucide.ts [--check]`).
- `examples/` — 7 curated flagship showcase SVGs (`meta.json` + SVG sources across all 4 profiles) and deterministic compiled manifest `examples/dist/manifest.json` (generated; never hand-edit).
- `scripts/build-examples.ts` — deterministic example validator & compiler (`node scripts/build-examples.ts [--check] [--require-chrome]`).
- `scripts/verify-release-tag.ts` — zero-dependency release tag, manifest, and changelog verifier used by `.github/workflows/release.yml`.

## Public Hygiene & Security Boundaries

- **Strictly self-contained:** never add relative `file:../` dependencies, sibling workspace overrides, or references to private repositories or internal domains.
- **No secrets or machine paths:** never commit API keys, tokens, `.env*` files (except `.env.example`), pairing configs, or local absolute filesystem paths.
- **No generated-artifact drift:** never hand-edit `specs/dist/catalog.json`, `plugins/miter/skills/svg-craft/**`, `packages/lucide/src/generated/**`, `packages/lucide/svg/**`, or `examples/dist/manifest.json`; edit `specs/rules/**` (`pnpm specs:build`), `packages/lucide/recipes/*.json` (`pnpm icons:build`), or `examples/*/meta.json` & SVGs (`pnpm examples:build`).
- **Keep modules concise:** follow `@judexlabs/remand-lint/oxlint/all` (`max-exports-per-module <= 6`, modules `< 500` lines), import test helpers from `'vite-plus/test'`, and use zero test doubles (`vi.fn`, `vi.spyOn`, `vi.mock`).
- **Pre-commit / pre-push review:** inspect `git status` and `git diff` (ensure `.superpowers/` and `docs/superpowers/` are never committed) before committing or pushing.

## Development & Verification

Prerequisites: Node.js `>=24.0.0` and `pnpm@12.30.1`.

```bash
pnpm install
pnpm specs:build
pnpm specs:check
pnpm icons:build
pnpm icons:check
pnpm examples:build
pnpm examples:check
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

- `apps/site` runs VitePress 2.0 as pure static assets (`dist/`) on Cloudflare Workers Static Assets (`wrangler.jsonc`, `html_handling: "drop-trailing-slash"`, `not_found_handling: "404-page"`) with a standalone bundler `apps/site/tsconfig.json` (`typescript@6`, `vue-tsc`, `"moduleResolution": "Bundler"`, `"paths": { "@/*": ["./src/*"] }`); `miter/vite.config.ts` ignores generated `apps/site/{dist,.wrangler,.vitepress/{cache,dist}}/**`, `apps/site/**/*.vue`, and `apps/site/**/*.md`.
- `pnpm site:build` pre-builds `@judexlabs/miter-core`, `@judexlabs/miter-renderer`, and `@judexlabs/miter-motion` before running `vitepress build`; `pnpm site:check` runs `vp -C apps/site check --deny-warnings && pnpm --filter @judexlabs/miter-site exec vue-tsc --noEmit`.
- **Cloudflare Workers Git Build settings** (`judexlabs-miter`):
  - Root directory: `/`
  - Build command: `pnpm site:build`
  - Deploy command: `pnpm --filter @judexlabs/miter-site exec wrangler deploy`
  - Custom domain: `miter.judexlabs.com`
  - Watch paths: `apps/site/*`, `specs/dist/catalog.json`, `examples/dist/manifest.json`, `packages/cli/package.json`, `packages/core/package.json`, `packages/core/src/*`, `packages/renderer/package.json`, `packages/renderer/src/*`, `packages/motion/package.json`, `packages/motion/src/*`, `packages/lucide/package.json`, `packages/lucide/src/generated/manifest.json`, `pnpm-lock.yaml`

### Release & npm Trusted Publishing (OIDC)

- Pushing any tag matching `@judexlabs/miter-motion@<semver>`, `@judexlabs/miter-lucide@<semver>`, or `@judexlabs/miter@<semver>` triggers `.github/workflows/release.yml` (also runnable via `workflow_dispatch` with `tag`).
- The workflow verifies tags/manifests/changelogs via `scripts/verify-release-tag.ts`, runs zero-drift spec and Lucide checks, builds/lints/tests, idempotently checks `npm view`, packs via `pnpm --filter <pkg> pack`, publishes with `npm publish --provenance --access public` (OIDC, `NODE_AUTH_TOKEN: ''`), and creates/updates the GitHub Release (marking only stable `@judexlabs/miter` releases as `--latest`).
- **npmjs.com Trusted Publisher settings** (configure on all 3 packages): Publisher `GitHub Actions`, owner `judexlabs`, repository `miter`, workflow filename `release.yml`, blank environment name.
