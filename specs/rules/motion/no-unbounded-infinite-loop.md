---
id: miter/motion/no-unbounded-infinite-loop
category: motion
layer: static
profiles: [icon]
severity: warn
autofixable: false
status: active
standards:
  - WCAG 2.2 SC 2.2.2 Pause, Stop, Hide
---

## Summary

Warn when an `icon` SVG runs an unconditional `infinite` CSS or SMIL animation without interaction scoping (`:hover`, `:focus`, `:focus-visible`, `[data-state]`, `[aria-*]`) or an explicit `data-motion="ambient"` opt-in.

## Why

Always-on infinite motion across UI icons distracts users, violates WCAG 2.2 SC 2.2.2 guidelines for non-essential continuous movement, and increases idle power draw.

## Implement & Fix

Scope icon animations to user interaction states (`.icon-btn:hover .part`, `[data-state="active"] .part`), use finite iteration counts (`1`–`3`), or explicitly opt in genuinely intentional ambient indicators with `data-motion="ambient"`.

## Do NOT

- Do not attach unconditional `animation: ... infinite` loops to static UI toolbar or navigation icons.
- Do not add `data-motion="ambient"` as a blanket bypass on decorative UI icons.
