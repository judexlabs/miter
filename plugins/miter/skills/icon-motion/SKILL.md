---
name: icon-motion
description: Author, compile, and visually verify semantic pure-SVG icon animations using MotionRecipe v1, `miter_inspect`, `miter_animate`, `miter_check`, and `miter_verify_motion` with multi-frame Chrome filmstrip PNGs.
---

# Icon Motion Choreography & Verification Loop

Use **icon-motion** whenever turning static UI SVG icons (such as Lucide or custom product icons) into refined, Miter-compliant animated SVGs or curating `MotionRecipe` v1 entries for icon packs (`@judexlabs/miter-<pack>`).

Never guess `<path>` indices or emit hand-hacked CSS keyframes without multi-frame verification.

## 6-Step Closed-Loop Workflow

1. **Inspect Geometry (`miter_inspect`):**
   - Run `miter_inspect` on the source SVG to obtain exact element indices (`0..N-1` in document order across `path`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`), tag names, and `getBBox()` coordinates in `viewBox` user units.
2. **Assign Semantic Parts & Physical Pivots:**
   - Name each moving part semantically (`dome`, `clapper`, `lid`, `arrow`, `tray`, `needle`, `wave-inner`, `wave-outer`).
   - Anchor `origin` to the physical hinge/pivot using normalized `fill-box` fractions `{ x, y }` in `[0, 1]` (default `transformBox: "fill-box"`). Use `{ x, y, space: "viewBox" }` **only** with explicit `transformBox: "view-box"`.
3. **Draft `MotionRecipe` v1 JSON:**
   - Use compositor-safe properties only: `rotate`, `translateX`, `translateY`, `scale`, `scaleX`, `scaleY`, `skewX`, `skewY`, `opacity`, and `draw` (`[0, 1]` -> `pathLength="1"`). Never animate `d`, `width`, `height`, `x`, `y`, `cx`, `cy`, `r`, or `fontSize`.
   - Choose restrained micro-motion suitable for 16–24px UI chrome:
     - **Duration:** `220ms–550ms` (ambient loaders `800ms–1200ms`).
     - **Easing tokens:** `snappy` (crisp spring), `tactile` (playful spring), `smooth` (`cubic-bezier(0.16, 1, 0.3, 1)`), or explicit `{ type: "spring", visualDuration, bounce }` (`visualDuration` in seconds).
     - **Displacement:** keep translations within `±2` user units and rotations restrained so strokes remain inside the `viewBox` safe inset.
     - **Follow-through:** add `30ms–60ms` delay between primary and secondary parts (e.g., bell dome -> clapper, inner wave -> outer wave).
     - **Trigger discipline:** default to `trigger: "hover"`. Use `trigger: "ambient"` **only** for genuine continuous indicators (`loader-circle`), never decorative UI icons.
4. **Compile (`miter_animate` / `miter animate`):**
   - Pass the SVG + `recipe` (or a universal `preset`: `pop`, `draw`, `nudge-right`, `nudge-left`, `nudge-up`, `nudge-down`, `shake`, `stagger`, `spin`, `pulse`).
   - Output is idempotent (`<style data-miter-motion="">`), stamps `data-state="active"` triggers, declares `transform-box: fill-box`, stamps `pathLength="1"` for `draw`, ensures accessible defaults, and echoes every selector verbatim inside `@media (prefers-reduced-motion: reduce)`.
5. **Audit Static Compliance (`miter_check`):**
   - Call `miter_check` with `profile: "icon"` and require **0 errors and 0 warnings**.
6. **Verify Multi-Frame Motion (`miter_verify_motion` / `miter verify-motion`):**
   - Run with `renderFilmstrip: true` (or `--filmstrip-png /tmp/strip.png`).
   - Require `ok: true` with zero `MTR-MOTION-001` (missing animations), `MTR-MOTION-002` (mid-motion `viewBox` clipping), or `MTR-MOTION-003` (no-op dead animation).
   - Inspect the filmstrip PNG visually to confirm pivot anchoring, smooth follow-through, stroke legibility, and zero unintended overlap or clipping. Refine the recipe and repeat steps 4–6 if anything looks off.

## Persisting to an Icon Pack

When curating recipes inside an icon-set package (such as `packages/lucide/recipes/<name>.json`):

1. Bind `geometryHash` to the 16-hex normalized fingerprint from `fingerprintSvg(upstreamSvg)` so upstream path changes fail closed during builds.
2. Record human-readable `parts` metadata alongside self-contained `target: { kind: "index", index, tag }` tracks.
3. Run the pack compiler gate (`pnpm icons:build` / `pnpm icons:check`) and multi-frame Chrome verification across the pack before committing.

## Do NOT

- Do not attach unconditional `infinite` loops to static toolbar or navigation icons.
- Do not mix `space: "viewBox"` origins with `transformBox: "fill-box"`.
- Do not hand-edit generated icon pack files (`src/generated/**`, `svg/*.svg`, `dist/manifest.json`); edit `recipes/*.json` and re-run the build script.
- Do not accept an icon recipe solely on XML validity without running `miter_verify_motion`.
