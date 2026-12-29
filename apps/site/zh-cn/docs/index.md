---
title: Miter 文档
description: Miter 概览 — 双层静态 AST 与本地 Chrome getBBox() SVG 校验、4 种场景预设、6 项安全确定性自动修复与 7 工具 stdio MCP 服务。
---

Miter（`@judexlabs/miter` v<ProductVersion product="miter" />）是一款精确的 SVG 与动效校验器、本地 Chrome `getBBox()` 几何检查器、安全自动修复工具以及 stdio MCP 服务。它专门捕获仅检查 XML 的工具会漏掉的两类问题：XML 合法但在真实浏览器中裁剪、重叠或文字溢出的图形，以及内联网页 SVG 与独立导出图形中的主题、动效和 GitHub Camo 不变量破损。

::: info 预发布安装提示
若 `@judexlabs/miter` 尚未发布到 npm 或你正在使用源码克隆仓库，请采用 [安装指南](/zh-cn/docs/installation#本地仓库回退方案) 中的本地仓库回退方案。
:::

## Miter 检查什么

Miter 内置 <UpstreamCount source="miter" metric="rules" /> 条激活规则（<UpstreamCount source="miter" metric="staticRules" /> 条静态规则、<UpstreamCount source="miter" metric="renderedRules" /> 条渲染几何规则）、<UpstreamCount source="miter" metric="profiles" /> 种场景预设、<UpstreamCount source="miter" metric="autofixRules" /> 项安全确定性自动修复，以及 <UpstreamCount source="miter" metric="mcpTools" /> 个 stdio MCP 工具，且零 Playwright 或 Puppeteer 依赖。

<DocsCardGrid>
  <DocsCard title="安装指南" icon="rocket" href="/zh-cn/docs/installation">

Node.js 24+、只读 Chrome/Chromium 发现、多 Harness 插件、`npx` 与本地克隆仓库配置。

</DocsCard>
  <DocsCard title="快速开始" icon="open-book" href="/zh-cn/docs/quick-start">

跑通首个 `check`、`fix --dry-run`、`inspect --json --render-png` 与 `explain` 闭环。

</DocsCard>
  <DocsCard title="场景预设与配置" icon="setting" href="/zh-cn/docs/profiles-and-config">

使用 `miter.json` 与 `data-miter-*` 属性配置 `icon`、`illustration`、`diagram` 与 `standalone` 策略。

</DocsCard>
  <DocsCard title="规则参考" icon="warning" href="/zh-cn/docs/rules">

浏览全部 <UpstreamCount source="miter" metric="rules" /> 条规则：基础（<UpstreamCount source="miter" metric="coreRules" /> 条）、动效（<UpstreamCount source="miter" metric="motionRules" /> 条）与图表及渲染（<UpstreamCount source="miter" metric="diagramRules" /> 条）。

</DocsCard>
  <DocsCard title="安全修复与几何检查" icon="magnifier" href="/zh-cn/docs/autofix-and-inspect">

查看 <UpstreamCount source="miter" metric="autofixRules" /> 项确定性自动修复、明确拒绝项与 Chrome `getBBox()` 输出结构。

</DocsCard>
  <DocsCard title="MCP 与 Agent 技能" icon="puzzle" href="/zh-cn/docs/mcp-and-skills">

接入 <UpstreamCount source="miter" metric="mcpTools" /> 个 stdio MCP 工具、热复用 Chrome 会话池、`svg-craft` 与 `miter` 验证闭环。

</DocsCard>
</DocsCardGrid>

## 架构概览

- 静态层（`@judexlabs/miter-core`）：使用 `htmlparser2`/`domhandler` 解析 SVG、使用 `css-tree` 解析样式表、使用 `svg-pathdata` 解析 `<path d="...">` 几何数据，毫秒级运行且不触发浏览器发现。
- 渲染层（`@judexlabs/miter-renderer`）：通过 Node 24+ 原生 `WebSocket` CDP 连接本地已安装的 Chrome 或 Chromium，拦截全部外网请求，并在 `viewBox` 用户单位下测量真实的 `getBBox()`、`getScreenCTM()` 与 `getPointAtLength()` 坐标。
- 单一规范源管道：`specs/` 下的规则 Markdown 与 `pass`/`fail` 夹具确定性编译为 `specs/dist/catalog.json` 与 `svg-craft` 创作技能。
- CLI 与 stdio MCP（`@judexlabs/miter`）：提供 `check`、`fix`、`inspect`、`explain` 与 `mcp` 子命令，支持 Compact、JSON v1 与 SARIF 2.1.0 输出格式。

## 双重许可

- 源代码、Schema、CLI、渲染探针、MCP 服务、插件与站点源码采用 MIT 许可。
- `specs/`、`apps/site/docs/` 与 `apps/site/zh-cn/docs/` 下的规范与文档正文采用 CC BY 4.0 许可。
- 品牌标志、站点图标、OpenGraph 图片与商标由 `NOTICE` 保留所有权利；自托管 `Inter` 与 `JetBrains Mono` 可变字体采用 SIL OFL-1.1 许可。
