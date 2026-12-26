---
id: miter/core/no-hardcoded-color
category: core
layer: static
profiles: [icon, illustration, diagram]
severity: error
profileSeverities: { icon: error, illustration: error, diagram: warn }
autofixable: false
status: active
standards:
  - CSS Color 4
  - CSS Custom Properties
---

## Summary

Disallow hardcoded color literals (`#hex`, `rgb()`, `rgba()`, `hsl()`, `hsla()`, `oklch()`, named colors) in `icon`, `illustration`, and `diagram` profiles; allow `none`, `currentColor`, `transparent`, and `var(--*)`.

## Why

Inline web SVGs with hardcoded `#hex` fills or strokes break dark mode, high-contrast themes, and host design-system token inheritance. In `standalone` (GitHub Camo / static image) exports, inline `#hex` is intentionally permitted.

## Implement & Fix

Use `currentColor` for monochrome UI `icon` strokes/fills and CSS custom properties (`var(--fg)`, `var(--muted)`, `var(--accent)`) with optional safe fallback values for `illustration` and `diagram` assets. Set `data-miter-profile="standalone"` for static README/Camo exports that require self-contained `#hex` colors.

## Do NOT

- Do not guess or auto-replace `#hex` values with fabricated CSS variable names via `--fix`.
- Do not use `var(--*)` inside `standalone` Camo-safe SVGs; `standalone` disables this rule and enforces `standalone-camo-safe` instead.
