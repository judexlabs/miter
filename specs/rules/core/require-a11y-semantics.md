---
id: miter/core/require-a11y-semantics
category: core
layer: static
profiles: [icon, illustration, diagram, standalone]
severity: warn
autofixable: false
status: active
standards:
  - WAI-ARIA Graphics Module
  - WCAG 2.2 SC 1.1.1 Non-text Content
---

## Summary

Require explicit accessibility semantics on the root `<svg>`: decorative `icon` SVGs must set `aria-hidden="true"` and `focusable="false"`, or expose `role="img"` with a non-empty `<title>` or `aria-label`; `illustration`, `diagram`, and `standalone` SVGs must expose `role="img"` with a non-empty `<title>` or `aria-label`.

## Why

Without explicit ARIA semantics, screen readers either skip meaningful diagrams or announce raw path counts and unlabeled graphics, and older/embedded focus engines may tab into decorative icons.

## Implement & Fix

For decorative inline icons paired with visible text, add `aria-hidden="true" focusable="false"` to `<svg>`. For standalone icons, illustrations, diagrams, and exported assets, add `role="img"` plus either a descriptive `<title>` child (optionally linked via `aria-labelledby`) or an `aria-label` attribute.

## Do NOT

- Do not auto-generate meaningless placeholder `<title>` text via `--fix`.
- Do not set `aria-hidden="true"` on informative diagrams or charts that lack surrounding text alternatives.
