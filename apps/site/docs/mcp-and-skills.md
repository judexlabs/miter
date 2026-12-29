---
title: MCP & Agent Skills
description: Integrate Miter's 7 stdio MCP tools, warm Chrome session pool, svg-craft authoring skill, icon-motion choreography skill, and miter verification skill into coding agents.
---

Miter ships three complementary `agentskills.io` skills alongside a 7-tool stdio MCP server (`miter mcp`):

- **`svg-craft` (Authoring Craft Skill):** Compiled deterministically from `specs/rules/**` via `scripts/build-specs.ts` so agents author clean geometry, motion, and Camo-safe SVGs on the first pass.
- **`icon-motion` (Choreography Skill):** Guides agents through inspecting `getBBox()` primitives, drafting `MotionRecipe` v1 JSON, compiling with `miter_animate`, auditing `icon` compliance, and visually checking Chrome filmstrip PNGs via `miter_verify_motion`.
- **`miter` (Tool Verification Skill):** Guides agents through the closed-loop verification workflow: choose profile, run `miter_check`, apply safe `miter_fix`, inspect rendered bounding boxes with `miter_inspect`, explain rules, and re-verify.

## The 7 MCP Tools

| Tool                  | Inputs                                                                                       | Behavior                                                                                                                                                                          |
| --------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `miter_check`         | `path` or `svg`, `profile?`, `mode?` (`auto` \| `static` \| `rendered`), `configPath?`       | Audits static and optional rendered rules. `mode: "auto"` skips rendered rules with `CHROME_UNAVAILABLE` if Chrome is absent; `mode: "rendered"` fails closed with `MTR-ENV-001`. |
| `miter_fix`           | `path` or `svg`, `profile?`, `write?` (default `false`), `mode?`, `configPath?`              | Applies the 6 safe deterministic autofixes and re-checks. Returns `changed`, `wrote`, `appliedRules`, `svg`, and `report`.                                                        |
| `miter_inspect`       | `path` or `svg`, `profile?`, `configPath?`                                                   | Launches or reuses the warm Chrome session and returns `schemaVersion: 1`, `viewBox`, `elements`, `defsIds`, and `resolvedFonts`.                                                 |
| `miter_explain_rule`  | `ruleId`                                                                                     | Returns compiled `Summary`, `Why`, `Implement & Fix`, `Do NOT`, and `Standards` metadata.                                                                                         |
| `miter_list_rules`    | `profile?`, `category?` (`core` \| `motion` \| `diagram`), `layer?` (`static` \| `rendered`) | Lists active rules matching the optional filters.                                                                                                                                 |
| `miter_animate`       | `path`/`svg` or `pack`+`icon`, `preset?`, `recipe?`, `trigger?`, `write?`                    | Compiles a pure-SVG animation using a universal preset, `MotionRecipe` v1, or user-installed `@judexlabs/miter-<pack>` package and runs static icon compliance checks.            |
| `miter_verify_motion` | `path` or `svg`, `frames?`, `tolerance?`, `renderFilmstrip?`, `filmstripOut?`                | Scrubs CSS Web Animations across sampled timestamps in local Chrome and optionally returns/saves a filmstrip PNG.                                                                 |

Provide exactly one of `path` or inline `svg` to `miter_check`, `miter_fix`, and `miter_inspect`.

::: warning Safe default for miter_fix
When passing `path` to `miter_fix`, `write` defaults to `false` (preview only). Pass `write: true` explicitly to persist changes atomically to disk. Passing `write: true` without `path` is rejected. If rendered checks are blocked by `MTR-ENV-001`, `miter_fix` skips writing to disk.
:::

## Warm Chrome Session Pool

Unlike one-shot CLI invocations that launch and close a fresh browser per command, `miter mcp` uses a serialized `WarmSessionManager`:

- Launches Chrome lazily on the first rendered check or `miter_inspect` call.
- Serializes concurrent MCP tool calls through a FIFO queue so one headless session never races navigations or viewport overrides.
- Keeps the browser warm across consecutive edits and automatically closes it after 60 seconds (`60_000` ms) of inactivity using an `unref()` idle timer.
- Discards and recreates the session on unexpected runtime errors (without swallowing `ChromeUnavailableError`).
- Closes the browser cleanly and removes its temporary `userDataDir` on MCP shutdown.

## Recommended Closed-Loop Workflow

1. **Author with `svg-craft`:** Generate SVGs respecting profile color policies, `viewBox`, `transform-box`, and accessibility semantics.
2. **Audit with `miter_check`:** Pass `profile` when intent is ambiguous (especially `standalone` for README/Camo graphics).
3. **Preview & Apply `miter_fix`:** Call `miter_fix` first to inspect safe edits; pass `write: true` when persisting file changes.
4. **Debug Geometry with `miter_inspect`:** On `viewbox-clipping`, `text-bbox-overflow`, `element-collision`, or `edge-crosses-text`, read exact `bbox` and `padding` values in `viewBox` user units before adjusting coordinates.
5. **Explain & Re-verify:** Call `miter_explain_rule` whenever a rule's `Do NOT` boundary is unclear, then re-run `miter_check` until clean.

## Spec-to-Skill Integrity

Do not hand-edit `specs/dist/catalog.json` or `plugins/miter/skills/svg-craft/**`. Edit canonical rule Markdown under `specs/rules/**` and run `node scripts/build-specs.ts` (`--check` runs in CI to guarantee zero drift).
