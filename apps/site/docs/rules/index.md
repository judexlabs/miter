---
title: Rule Reference
description: Complete catalog index of all 20 active Miter rules — 10 core static rules, 5 motion rules, and 5 diagram & rendered geometry rules.
---

Miter enforces <UpstreamCount source="miter" metric="rules" /> active rules compiled from single-source Markdown specs and mandatory `pass`/`fail` fixtures under `specs/`: <UpstreamCount source="miter" metric="staticRules" /> static rules (AST, CSS, and path checks) and <UpstreamCount source="miter" metric="renderedRules" /> rendered Chrome geometry probes, with <UpstreamCount source="miter" metric="autofixRules" /> safe deterministic autofixes.

## Rule Categories

<DocsCardGrid>
  <DocsCard title="Core Rules (10)" icon="approve-check" href="/docs/rules/core">

<DocsBadge text="Static · AST & Security" variant="note" /> `viewBox`, coordinate precision, `<defs>` ID collisions, color policy, embeds, node budgets, accessibility, filters, `<foreignObject>`, and GitHub Camo safety.

</DocsCard>
  <DocsCard title="Motion Rules (5)" icon="sun" href="/docs/rules/motion">

<DocsBadge text="Static · CSS & SMIL" variant="tip" /> `transform-box`, `prefers-reduced-motion`, compositor-only animation properties, `pathLength="1"`, and bounded icon motion.

</DocsCard>
  <DocsCard title="Diagram & Rendered Rules (5)" icon="magnifier" href="/docs/rules/diagram">

<DocsBadge text="4 Rendered + 1 Static" variant="caution" /> Real Chrome `getBBox()` clipping, text overflow, node collisions, edge-over-text intersections, and `non-scaling-stroke`.

</DocsCard>
</DocsCardGrid>

## Inspect Any Rule from the CLI or MCP

```bash
miter explain miter/diagram/text-bbox-overflow
```

Connected coding agents receive the same compiled rule specification via `miter_explain_rule` or filtered listings via `miter_list_rules`.

## All Rules at a Glance

<RuleIndexTable source="miter" locale="en" />

## Profile-Specific Severities

Three core rules adjust severity per profile while keeping the same rule ID:

- `miter/core/defs-id-collision` — `error` in `icon`, `illustration`, and `diagram`; `warn` for generic exporter IDs in `standalone` (within-document duplicates stay `error`).
- `miter/core/expensive-filter` — `error` in `icon` (or when attached to any animated element); `warn` in static `illustration`, `diagram`, and `standalone`.
- `miter/core/no-hardcoded-color` — `error` in `icon` and `illustration`; `warn` in `diagram`; excluded from `standalone` (enforced by `miter/core/standalone-camo-safe` instead).
