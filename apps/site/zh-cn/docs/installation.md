---
title: 安装指南
description: 为 Antigravity、Claude Code、Codex、通用 mcpServers 客户端安装 Miter CLI、stdio MCP 服务与 Agent 技能，或使用本地克隆仓库回退方案。
---

Miter 需要 Node.js `>=24.0.0`（用于原生 `WebSocket` CDP 连接，无需 Playwright 或 Puppeteer）。本地 Google Chrome / Chromium 对静态检查可选，对 `miter inspect` 与渲染几何审计必需。

## Chrome / Chromium 自动发现

Miter 以严格只读方式发现本地浏览器，绝不会下载 Chromium：

1. 显式传入的 `chromePath` 参数（API）或 `MITER_CHROME_PATH` 环境变量。
2. 操作系统标准 Chrome / Chromium 安装路径：
   - macOS：`/Applications/Google Chrome.app/...`、Chrome Canary、`/Applications/Chromium.app/...` 及其 `~/Applications/` 对应路径。
   - Linux：`/usr/bin/google-chrome`、`google-chrome-stable`、`chromium`、`chromium-browser`、`/snap/bin/chromium`、`/opt/google/chrome/chrome`。
   - Windows：`LOCALAPPDATA`、`PROGRAMFILES` 与 `PROGRAMFILES(X86)` 下的 `Google\Chrome\Application\chrome.exe` 与 `Chromium\Application\chrome.exe`。
3. 现有本地 Playwright Chromium 缓存（若设置了非 `0` 的 `PLAYWRIGHT_BROWSERS_PATH` 则优先检查，其次为 `~/Library/Caches/ms-playwright`、`$XDG_CACHE_HOME/ms-playwright` / `~/.cache/ms-playwright` 或 `%LOCALAPPDATA%\ms-playwright`）。

若浏览器位于非标准目录，请设置 `MITER_CHROME_PATH`：

```bash
export MITER_CHROME_PATH="/path/to/chromium"
```

::: info 显式路径校验
设置 `MITER_CHROME_PATH`（或传入 `chromePath`）后，Miter 会校验该路径是否为可执行文件；若无效会立即返回 `MTR-ENV-001`，而不会静默回退到其他浏览器。
:::

## 按 Agent Harness 安装

<DocsTabs :items='[{"value":"antigravity","label":"Antigravity"},{"value":"claude-code","label":"Claude Code"},{"value":"codex","label":"Codex"},{"value":"npx","label":"npx / 其他"}]'>
  <DocsTabItem value="antigravity">

直接从仓库 `release` 分支安装 Miter 插件：

```bash
agy plugin install https://github.com/judexlabs/miter/tree/release/plugins/miter
```

</DocsTabItem>
  <DocsTabItem value="claude-code">

在 Claude Code 中添加插件市场并安装 `svg-craft` 与 `miter` 技能及 stdio MCP 配置：

```text
/plugin marketplace add judexlabs/miter
/plugin install miter@miter
```

</DocsTabItem>
  <DocsTabItem value="codex">

添加市场并安装 Miter 插件：

```bash
codex plugin marketplace add judexlabs/miter
codex plugin add miter@miter
```

</DocsTabItem>
  <DocsTabItem value="npx">

适用于 Cursor、Windsurf、OpenCode、Gemini CLI 或其他兼容 MCP 的客户端：

1. 安装两个技能：

   ```bash
   npx -y skills add https://github.com/judexlabs/miter/tree/release/plugins/miter --skill svg-craft --skill miter
   ```

   若所用 `skills` CLI 版本不支持 `tree/` 子路径，请使用全深度回退命令：

   ```bash
   npx -y skills add judexlabs/miter --full-depth --skill svg-craft --skill miter
   ```

2. 在客户端的 `mcpServers` 配置中注册 stdio MCP 服务：

   ```json
   {
     "mcpServers": {
       "miter": {
         "command": "npx",
         "args": ["-y", "@judexlabs/miter", "mcp"]
       }
     }
   }
   ```

</DocsTabItem>
</DocsTabs>

## 本地仓库回退方案

当 `@judexlabs/miter` 尚未发布到 npm 或需要调试本地未发布改动时，请使用此方案。

<DocsSteps>

1. 克隆仓库并构建全部工作区包：

   ```bash
   git clone https://github.com/judexlabs/miter.git
   cd miter
   pnpm install
   pnpm build
   ```

2. 将 MCP 客户端配置指向构建后的 CLI 入口 `<repo-root>/packages/cli/dist/cli.js`：

   ```json
   {
     "mcpServers": {
       "miter": {
         "command": "node",
         "args": ["<repo-root>/packages/cli/dist/cli.js", "mcp"]
       }
     }
   }
   ```

3. 直接对本地 SVG 文件运行 CLI：

   ```bash
   node packages/cli/dist/cli.js check assets/**/*.svg
   ```

</DocsSteps>

## 验证安装

重启或重载 Harness 后，调用 `miter_list_rules` 确认返回全部 <UpstreamCount source="miter" metric="rules" /> 条规则（10 条基础、5 条动效、5 条图表）。随后通过 `miter_check` 对以下内联 SVG 执行冒烟检查：

```svg
<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  <path d="M4 12h16" stroke="currentColor" stroke-width="2" />
</svg>
```

独立的安装指南也同步维护于 [INSTALL.md](https://github.com/judexlabs/miter/blob/release/INSTALL.md)。
