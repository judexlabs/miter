---
id: miter/core/no-unsafe-embed
category: core
layer: static
profiles: [icon, illustration, diagram, standalone]
severity: error
autofixable: false
status: active
standards:
  - OWASP SVG Security
  - SVG 2 Scripting & External Resources
---

## Summary

Forbid `<script>` elements, inline `on*` event handler attributes, `javascript:` URIs, external `http(s)://` resource URLs, and CSS `@import` rules inside SVG documents.

## Why

Embedded scripts, event handlers, and `javascript:` URIs create XSS vectors when SVGs are rendered inline or opened directly, while external `http(s)://` links and `@import` rules leak user metadata, break offline/sandboxed rendering, and fail Content Security Policy checks.

## Implement & Fix

Remove all `<script>` tags, `on*` attributes (such as `onload`, `onclick`, `onerror`), `javascript:` hrefs, `@import` rules, and external `http(s)://` asset/font references. Use self-contained geometry, inline `<style>` rules, or local `<defs>` `#id` references instead.

## Do NOT

- Do not fetch remote fonts, images, or stylesheets via `http://` or `https://` inside an SVG asset.
- Do not embed interactive JavaScript inside static or inline vector assets.
