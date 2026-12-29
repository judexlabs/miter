---
layout: home
title: Miter — 精确 SVG 与动效几何校验器 | Judex Labs
titleTemplate: false
description: 拦截 XML 合法却在真实浏览器中裁剪、重叠或文字溢出的 SVG，以及破损的主题、动效与 GitHub Camo 不变量。双层静态 AST + 本地 Chrome getBBox() 几何检查、4 种预设、6 条安全自动修复与 7 个 stdio MCP 工具。

hero:
  name: Miter
  text: 精确的 SVG 与动效几何校验。
  tagline: 拦截 XML 合法但在真实浏览器中裁剪、重叠或文字溢出的图形，以及内联网页 SVG 与独立导出图形中的主题、动效和 GitHub Camo 不变量破损。20 条规则（16 静态 / 4 渲染）、4 种预设、6 项自动修复、7 个 MCP 工具。
  actions:
    - theme: brand
      text: 体验实时工作台
      link: /zh-cn/playground
    - theme: alt
      text: 浏览动效图标
      link: /zh-cn/icons
    - theme: alt
      text: 阅读文档
      link: /zh-cn/docs

features:
  - title: 双层校验体系
    details: 将毫秒级静态 AST、CSS 与路径检查，与基于 Node 24+ 原生 WebSocket CDP 的本地 Chrome/Chromium getBBox()、getScreenCTM() 与 getPointAtLength() 探针结合（16 静态 / 4 渲染）。
    link: /zh-cn/docs/rules
  - title: 场景感知预设
    details: 分离 icon、illustration、diagram 与 GitHub Camo 安全的 standalone 规则，避免内联网页规则误报静态 README SVG。
    link: /zh-cn/docs/profiles-and-config
  - title: 安全确定性 --fix
    details: 确定性修复缺失 viewBox、坐标精度、&lt;defs&gt; ID 冲突、transform-box、作用域 CSS prefers-reduced-motion 与 non-scaling-stroke，绝不杜撰语义文案。
    link: /zh-cn/docs/autofix-and-inspect
  - title: 规范编译工艺与 MCP 闭环
    details: 从 specs/rules/ 确定性编译出 specs/dist/catalog.json 与 svg-craft 创作技能，并配套 miter 验证技能与 7 个 stdio MCP 工具。
    link: /zh-cn/docs/mcp-and-skills
---

## 安装 Miter {#install}

以 `@judexlabs/miter`（<ProductVersion product="miter" />）分发，包含 <UpstreamCount source="miter" metric="rules" /> 条规则（<UpstreamCount source="miter" metric="staticRules" /> 静态 / <UpstreamCount source="miter" metric="renderedRules" /> 渲染）、<UpstreamCount source="miter" metric="profiles" /> 种场景预设、<UpstreamCount source="miter" metric="autofixRules" /> 项自动修复与 <UpstreamCount source="miter" metric="mcpTools" /> 个 stdio MCP 工具。需要 Node.js `>=24.0.0`。

::: code-group

```sh [Antigravity]
agy plugin install https://github.com/judexlabs/miter/tree/release/plugins/miter
```

```text [Claude Code]
/plugin marketplace add judexlabs/miter
/plugin install miter@miter
```

```sh [Codex]
codex plugin marketplace add judexlabs/miter
codex plugin add miter@miter
```

```json [npx / MCP]
{
  "mcpServers": {
    "miter": {
      "command": "npx",
      "args": ["-y", "@judexlabs/miter", "mcp"]
    }
  }
}
```

```sh [本地源码]
pnpm install && pnpm build
node packages/cli/dist/cli.js check assets/**/*.svg
```

:::

::: info 可选的本地浏览器发现
本地 Chrome/Chromium 对静态检查可选，对 `miter inspect` 与渲染几何审计必需。Miter 以严格只读方式发现本地二进制文件，绝不会下载 Chromium。
:::

## 场景预设

| 预设           | 典型用途                           | 颜色策略                                              | 节点预算 | 渲染几何检查                                                                                    |
| -------------- | ---------------------------------- | ----------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------- |
| `icon`         | 内联 UI 图标                       | `currentColor` / `var(--*)`；`#hex` 报错（`error`）   | `<= 16`  | `viewbox-clipping`                                                                              |
| `illustration` | 内联分层插画                       | `var(--*)`；`#hex` 报错（`error`）                    | `<= 300` | `viewbox-clipping`, `text-bbox-overflow`                                                        |
| `diagram`      | 架构图与流程图                     | 优先 CSS 变量；`#hex` 警告（`warn`）                  | `<= 500` | 全部 4 项（`viewbox-clipping`, `text-bbox-overflow`, `element-collision`, `edge-crosses-text`） |
| `standalone`   | GitHub README / Camo / `<img>` SVG | 允许显式 `#hex`；禁止 `var(--*)` 与 `<foreignObject>` | `<= 500` | `viewbox-clipping`, `text-bbox-overflow`                                                        |

## 探索交互工具与文档

<DocsCardGrid>
  <DocsCard title="SVG 实时工作台" description="在无脚本浏览器沙盒中运行全部 20 条真实 Miter 规则、实时 DOM getBBox() 探测与自动修复。" href="/zh-cn/playground" icon="magnifier" />
  <DocsCard title="动效 SVG 图标" description="浏览 32 个精选纯 SVG Lucide 动效图标，通过多帧防裁切验收并查看 MotionRecipe v1。" href="/zh-cn/icons" icon="sun" />
  <DocsCard title="精选成品展厅" description="查看 7 件覆盖 diagram、illustration、standalone 与 icon 的零警告验收成品。" href="/zh-cn/examples" icon="laptop" />
  <DocsCard title="20 条规范规则" description="完整浏览基础规则（10 条）、动效规则（5 条）、图表与渲染规则（5 条）及预设级别覆盖。" href="/zh-cn/docs/rules" icon="open-book" />
</DocsCardGrid>
