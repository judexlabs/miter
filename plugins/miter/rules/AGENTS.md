# Miter SVG & Motion Rules

- Read `svg-craft` before authoring or editing SVGs, and declare `data-miter-profile` (`icon`, `illustration`, `diagram`, `standalone`) when intent may be ambiguous.
- Verify every generated or edited SVG with `miter_check` (or `miter check`) rather than guessing XML or geometry validity by eye.
- Run `miter_fix` (or `miter fix`) for deterministic fixes; when inspecting file paths via `miter_fix`, `write` defaults to `false` (preview only)—pass `write: true` explicitly to persist.
- Call `miter_inspect` (or `miter inspect`) to read real Chrome `getBBox()` user-unit coordinates before adjusting layout to fix collisions, clipping, or text overflow.
- Never silence `CHROME_UNAVAILABLE` or `MTR-ENV-001` as a pass, never invent `<title>` copy or semantic color tokens blindly, and never add `var(--*)` or `<foreignObject>` to `standalone` SVGs.
- Use `miter_explain_rule` (or `miter explain <rule-id>`) for exact `Why`, `Implement & Fix`, and `Do NOT` guidance.
