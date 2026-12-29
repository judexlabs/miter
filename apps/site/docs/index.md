---
title: Miter Documentation
description: Overview of Miter — dual-layer static AST and local Chrome getBBox() SVG verification, 4 scenario profiles, 6 safe deterministic autofixes, and a 7-tool stdio MCP server.
---

Miter (`@judexlabs/miter` v<ProductVersion product="miter" />) is a precision SVG and motion linter, local Chrome `getBBox()` geometry inspector, safe autofixer, and stdio MCP server. It catches the two failure modes XML-only SVG linters miss: valid-XML graphics that clip, overlap, or overflow text in real browsers, and broken theme, motion, or GitHub Camo invariants across inline web SVGs and standalone exports.

::: info Pre-release installation
If `@judexlabs/miter` is not yet published on npm or you are working from a source checkout, use the Local Checkout fallback in [Installation](/docs/installation#local-checkout-fallback).
:::

## What Miter Checks

Miter ships <UpstreamCount source="miter" metric="rules" /> active rules (<UpstreamCount source="miter" metric="staticRules" /> static, <UpstreamCount source="miter" metric="renderedRules" /> rendered), <UpstreamCount source="miter" metric="profiles" /> scenario profiles, <UpstreamCount source="miter" metric="autofixRules" /> safe deterministic autofixes, and <UpstreamCount source="miter" metric="mcpTools" /> stdio MCP tools with zero Playwright or Puppeteer dependency.

<DocsCardGrid>
  <DocsCard title="Installation" icon="rocket" href="/docs/installation">

Node.js 24+, read-only Chrome/Chromium discovery, harness plugins, `npx`, and local checkout setup.

</DocsCard>
  <DocsCard title="Quick Start" icon="open-book" href="/docs/quick-start">

Run your first `check`, `fix --dry-run`, `inspect --json --render-png`, and `explain` loop.

</DocsCard>
  <DocsCard title="Profiles & Config" icon="setting" href="/docs/profiles-and-config">

Configure `icon`, `illustration`, `diagram`, and `standalone` policies with `miter.json` and data attributes.

</DocsCard>
  <DocsCard title="Rule Reference" icon="warning" href="/docs/rules">

Browse all <UpstreamCount source="miter" metric="rules" /> rules across Core (<UpstreamCount source="miter" metric="coreRules" />), Motion (<UpstreamCount source="miter" metric="motionRules" />), and Diagram & Rendered (<UpstreamCount source="miter" metric="diagramRules" />).

</DocsCard>
  <DocsCard title="Safe Autofix & Inspect" icon="magnifier" href="/docs/autofix-and-inspect">

Review all <UpstreamCount source="miter" metric="autofixRules" /> deterministic autofixes, explicit refusals, and Chrome `getBBox()` inspection output.

</DocsCard>
  <DocsCard title="MCP & Agent Skills" icon="puzzle" href="/docs/mcp-and-skills">

Wire the <UpstreamCount source="miter" metric="mcpTools" /> stdio MCP tools, warm Chrome session pool, `svg-craft`, and `miter` verification loop.

</DocsCard>
</DocsCardGrid>

## Architecture at a Glance

- **Static layer (`@judexlabs/miter-core`):** Parses SVG with `htmlparser2`/`domhandler`, stylesheets with `css-tree`, and `<path d="...">` geometry with `svg-pathdata`. Runs in milliseconds with zero browser discovery.
- **Rendered layer (`@judexlabs/miter-renderer`):** Connects to a locally installed Chrome or Chromium binary over Node 24+ native `WebSocket` CDP, blocks all outbound network requests, and measures real `getBBox()`, `getScreenCTM()`, and `getPointAtLength()` coordinates in `viewBox` user units.
- **Single-source spec pipeline:** Canonical rule Markdown and fixtures under `specs/` compile deterministically to `specs/dist/catalog.json` and the `svg-craft` authoring skill.
- **CLI & stdio MCP (`@judexlabs/miter`):** Exposes `check`, `fix`, `inspect`, `explain`, and `mcp` with Compact, JSON v1, and SARIF 2.1.0 output.

## Dual Licensing

- Source code, schemas, CLI, renderer probe, MCP server, plugins, and site source are licensed under **MIT**.
- Specification prose and documentation under `specs/`, `apps/site/docs/`, and `apps/site/zh-cn/docs/` are licensed under **CC BY 4.0**.
- Brand marks, favicons, OpenGraph images, and trademarks are reserved under `NOTICE`. Self-hosted `Inter` and `JetBrains Mono` variable fonts are licensed under **SIL OFL-1.1**.
