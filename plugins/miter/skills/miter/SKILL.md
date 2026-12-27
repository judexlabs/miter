---
name: miter
description: Audit SVG icons, illustrations, diagrams, and Camo-safe standalone graphics using Miter CLI or MCP (`miter_check`, `miter_fix`, `miter_inspect`, `miter_animate`, `miter_verify_motion`, `miter_explain_rule`, `miter_list_rules`), compile compliant pure-SVG animations, apply safe deterministic autofixes, and inspect real Chrome `getBBox()` and multi-frame motion filmstrips.
---

# Miter Verification & Geometry Loop

Use **Miter** after generating or editing any SVG (use `svg-craft` beforehand for authoring rules, and `icon-motion` for authoring semantic icon animations). Miter pairs zero-browser static AST/CSS/path checks with real headless Chrome `getBBox()`, `getScreenCTM()`, `getPointAtLength()`, and Web Animations multi-frame probes normalized to `viewBox` user units.

## Closed-Loop Workflow

1. **Choose Profile:** Pass `profile` (`icon`, `illustration`, `diagram`, `standalone`) or set `data-miter-profile="<profile>"` on `<svg>` when intent could be ambiguous (`flag` > `data-miter-profile` > `miter.json` glob > deterministic heuristic).
2. **Audit (`miter_check` / `miter check`):** Run static and rendered checks. Pass either a file `path` or inline `svg` string in MCP.
3. **Safe Autofix (`miter_fix` / `miter fix`):** Apply deterministic, non-destructive fixes (`require-viewbox`, `coordinate-precision`, `defs-id-collision`, `require-transform-box`, CSS-only `require-reduced-motion`, `non-scaling-stroke`).
   - **MCP safety default:** When passing `path` to `miter_fix`, `write` defaults to `false` (preview only). Pass `write: true` explicitly to persist changes to disk.
4. **Inspect Geometry (`miter_inspect` / `miter inspect`):** Whenever rendered rules report `viewbox-clipping`, `text-bbox-overflow`, `element-collision`, or `edge-crosses-text`, call `miter_inspect` to read exact element bounding boxes, container padding, `<defs>` IDs, and resolved font families before adjusting coordinates.
5. **Animate & Verify Motion (`miter_animate`, `miter_verify_motion`):** Compile pure-SVG animations from universal presets, `MotionRecipe` v1 JSON, or user-installed `@judexlabs/miter-<pack>` icon packs, then scrub Web Animations in Chrome to detect missing animations (`MTR-MOTION-001`), mid-motion `viewBox` clipping (`MTR-MOTION-002`), and no-op keyframes (`MTR-MOTION-003`) with optional filmstrip PNG capture.
6. **Explain & Re-verify:** Use `miter_explain_rule` (or `miter explain <rule-id>`) for `Why`, `Implement & Fix`, and `Do NOT` guidance, then re-run `miter_check` until clean.

## MCP Tools (`miter mcp`)

| Tool                  | Inputs                                                                                       | Behavior                                                                                                                                                                           |
| :-------------------- | :------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `miter_check`         | `path` or `svg`, `profile?`, `mode?` (`auto` \| `static` \| `rendered`), `configPath?`       | Runs static rules + rendered Chrome probes (`mode: "auto"` skips rendered rules with `CHROME_UNAVAILABLE` if Chrome is absent; `mode: "rendered"` fails closed with `MTR-ENV-001`) |
| `miter_fix`           | `path` or `svg`, `profile?`, `write?` (default `false`), `mode?`, `configPath?`              | Applies safe deterministic autofixes and re-checks; never guesses color tokens, `<title>` copy, dashed loop `pathLength`, or SMIL hiding                                           |
| `miter_inspect`       | `path` or `svg`, `profile?`, `configPath?`                                                   | Renders in headless Chrome and returns `viewBox` user-unit `bbox`, container `padding`, `defsIds`, and `resolvedFonts`                                                             |
| `miter_animate`       | `path`/`svg` or `pack`+`icon`, `preset?`, `recipe?`, `trigger?`, `write?`                    | Compiles a compliant pure-SVG animation and runs static `icon` compliance checks                                                                                                   |
| `miter_verify_motion` | `path` or `svg`, `frames?`, `tolerance?`, `renderFilmstrip?`, `filmstripOut?`                | Scrubs CSS Web Animations across sampled timestamps in Chrome and optionally returns/saves a filmstrip PNG                                                                         |
| `miter_explain_rule`  | `ruleId`                                                                                     | Returns full rule metadata, `Summary`, `Why`, `Implement & Fix`, `Do NOT`, and `Standards`                                                                                         |
| `miter_list_rules`    | `profile?`, `category?` (`core` \| `motion` \| `diagram`), `layer?` (`static` \| `rendered`) | Lists active Miter rules matching the optional filters                                                                                                                             |

## CLI Reference

```bash
miter check <paths...> [--profile icon|illustration|diagram|standalone] [--static-only|--rendered] [--strict-env] [--format compact|json|sarif] [--config miter.json] [--max-warnings <n>]
miter fix <paths...> [--profile ...] [--dry-run] [--static-only|--rendered] [--strict-env] [--format compact|json|sarif] [--config miter.json] [--max-warnings <n>]
miter inspect <file> [--profile ...] [--json] [--render-png <out.png>] [--config miter.json]
miter animate [file] [--preset <name>] [--recipe <path>] [--pack <pkg> --icon <name>] [--trigger hover|active|mount|ambient] [--out <path>] [--json]
miter verify-motion <file> [--frames <n>] [--tolerance <n>] [--filmstrip-png <out.png>] [--json]
miter explain <rule-id>
miter mcp
```

- **Exit codes:** `0` pass (0 errors and warnings within `--max-warnings`), `1` rule errors or warning budget exceeded, `2` operational/argument/parse error or fail-closed `MTR-ENV-001` (`--rendered` / `--strict-env` without Chrome).
- **Chrome discovery:** Checks explicit `chromePath` / `MITER_CHROME_PATH`, OS standard Chrome/Chromium paths, and existing local Playwright Chromium cache (read-only; never downloads Chromium). External network requests are blocked via CDP during audits.
- **Structural escape hatches (use sparingly):** `data-miter-role="bg|backdrop|decor|edge|node"` clarifies diagram intent; `data-miter-ignore` excludes decorative elements from rendered collision/overflow heuristics.
