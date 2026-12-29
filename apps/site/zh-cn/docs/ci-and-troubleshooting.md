---
title: CI 与故障排查
description: 在 GitHub Actions 中集成 SARIF 2.1.0 代码扫描，排查 MTR-ENV-001 与 MTR-PARSE-001，并了解离线 CDP 沙箱机制。
---

Miter 通过确定性退出码（`0`/`1`/`2`）、兼容 GitHub Code Scanning 的 SARIF 2.1.0 输出以及失败关闭的 Chrome 检查模式（`--rendered` / `--strict-env`）无缝接入 CI。

## GitHub Actions + SARIF 2.1.0

配合 `--format sarif` 与 `github/codeql-action/upload-sarif`，即可在 Pull Request 中行内展示诊断。若 runner 已安装 Chromium 请传入 `--rendered`；若只需零浏览器静态任务可传入 `--static-only`：

```yaml
name: SVG Audit
on:
  pull_request:
  push:
    branches: [release]

permissions:
  contents: read
  security-events: write

jobs:
  miter:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '24'
      - name: Run Miter rendered audit
        run: npx @judexlabs/miter check --rendered --format sarif assets/**/*.svg > miter.sarif
      - name: Upload SARIF to GitHub Code Scanning
        if: always()
        uses: github/codeql-action/upload-sarif@v3
        with:
          sarif_file: miter.sarif
```

::: info 预发布 CI 运行提示
在 `@judexlabs/miter` 尚未发布到 npm 之前，请在构建后的克隆仓库中直接执行 `node packages/cli/dist/cli.js check ...`。
:::

## 失败关闭模式：`--rendered` 与 `--strict-env`

默认 `auto` 模式下，如果未发现本地 Chrome 或 Chromium，Miter 会跑完 16 条静态规则并将 4 条渲染规则标记为 `skipped`（`CHROME_UNAVAILABLE`），静态通过时返回退出码 `0`。

在需要阻断几何回归的 CI 环境中：

- 传入 `--rendered`，缺失 Chrome 时直接报 `MTR-ENV-001`（退出码 `2`）。
- 在 `auto` 模式下附加 `--strict-env`，实现相同的失败关闭语义。
- 在 MCP 中为 `miter_check` 或 `miter_fix` 传入 `mode: "rendered"`。

当某文件没有任何激活的渲染规则（例如在 `miter.json` 中全部关闭）时，Miter 不会无谓启动 Chrome。

## 离线 CDP 沙箱

Miter 启动的每一个无头 Chrome 会话都运行在严格隔离环境中：

- 启用 CDP `Network` 拦截，阻断 `http://*`、`https://*`、`ws://*`、`wss://*`、`ftp://*` 与 `file://*` 全部外网与本地文件请求。
- 使用独立临时目录 `userDataDir`（`miter-chrome-*`），并在进程退出、`SIGINT`、`SIGTERM` 或会话关闭时清理。
- 将 `standalone` SVG 直接以 `image/svg+xml` 挂载（对齐 `<img>` / GitHub Camo 隔离语义），将内联网页预设挂载在中性 HTML 文档中。
- 等待 `document.fonts.ready` 完成后再执行 `getBBox()` 与 `getScreenCTM()` 采样。

## 故障排查

### `MTR-ENV-001`：未找到 Chrome/Chromium 可执行文件

- 确认标准系统路径或现有 Playwright Chromium 缓存中存在可执行二进制。
- 通过 `MITER_CHROME_PATH=/path/to/chrome` 指定非标准安装路径；请注意无效的显式路径会直接报错，不会静默回退。
- 在 macOS/Linux 上确认文件具备可执行权限（`chmod +x`）。
- 若只需静态 AST/CSS/路径检查，可传入 `--static-only`。

### `MTR-PARSE-001`：致命 SVG/XML 解析错误

- 确认文件包含合法的根 `<svg>` 元素及格式良好的 XML/SVG 标记。
- `MTR-PARSE-001` 固定返回退出码 `2`，且会跳过该文件的渲染探测。

### `standalone` SVG 出现意外报错

- 启发式推断永远不会自动选择 `standalone`。请在根 `<svg>` 添加 `data-miter-profile="standalone"`、在 `miter.json` 中配置路径匹配，或传入 `--profile standalone`。
- 在 `standalone` SVG 中将 CSS 自定义属性（`var(--*)`）替换为显式 `#hex` 颜色，并移除 `<foreignObject>`。

### 不同机器上的渲染字体度量不一致

- 运行 `miter inspect --json` 检查 `resolvedFonts`，确认浏览器实际使用的字体族。
- 为 CI runner 安装与线上一致的字体，或在设计图表时为文本框留足内边距（四周至少 2 个用户单位，按 8px 网格对齐）。
