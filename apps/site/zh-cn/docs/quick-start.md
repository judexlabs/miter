---
title: 快速开始
description: 在两分钟内走通 Miter 完整闭环 — check、fix --dry-run、inspect --json --render-png 与 explain。
---

本教程通过一张架构图 SVG，演示 Miter 的端到端检查、安全自动修复、Chrome 几何测量与规则解释流程。

## 示例 SVG

将以下内容保存为 `assets/diagrams/service.svg`：

```svg
<svg width="320" height="120" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <clipPath id="clip0">
      <rect x="0" y="0" width="320" height="120" />
    </clipPath>
  </defs>
  <rect x="20.12345" y="24" width="120" height="56" rx="8" fill="var(--card)" stroke="var(--border)" />
  <text x="80" y="56" text-anchor="middle" fill="var(--fg)">API Gateway Service</text>
</svg>
```

该图形虽然是合法 XML，但缺少 `viewBox`、包含 5 位小数坐标、使用了通用导出 ID `clip0`、缺少 `vector-effect="non-scaling-stroke"`，且在真实字体度量下可能溢出外框 `<rect>`。

::: tip 使用本地克隆仓库运行时
在 `@judexlabs/miter` 尚未发布到 npm 期间，请将下方命令中的 `npx @judexlabs/miter` 替换为 `node packages/cli/dist/cli.js`。
:::

## 1. 运行 `miter check` 审计

同时执行静态检查与 Chrome 渲染几何探针（默认 `auto` 模式在缺少 Chrome 时会以 `CHROME_UNAVAILABLE` 跳过渲染规则；加上 `--rendered` 则严格失败关闭）：

```bash
npx @judexlabs/miter check --rendered assets/diagrams/service.svg
```

若只需快速静态迭代、不启动 Chrome，可添加 `--static-only`：

```bash
npx @judexlabs/miter check --static-only assets/diagrams/service.svg
```

诊断结果以确定性单行格式输出，并在末尾附带汇总行与退出码（`0` 通过、`1` 存在错误或超出警告预算、`2` 致命/解析/环境错误）。

## 2. 使用 `fix --dry-run` 预览安全自动修复

在写入磁盘前先预览确定性修复：

```bash
npx @judexlabs/miter fix --dry-run assets/diagrams/service.svg
```

本例中 Miter 会建议以下 4 项修复：

- `miter/core/require-viewbox`：根据显式正数 `width`/`height` 插入 `viewBox="0 0 320 120"`。
- `miter/core/coordinate-precision`：将 `20.12345` 四舍五入为 `20.12`。
- `miter/core/defs-id-collision`：将 `clip0` 重命名为幂等前缀 `m-<6hex>-clip0` 并同步更新引用。
- `miter/diagram/non-scaling-stroke`：为带描边的 `<rect>` 添加 `vector-effect="non-scaling-stroke"`。

确认无误后移除 `--dry-run` 即可原子写入并立即重新校验：

```bash
npx @judexlabs/miter fix assets/diagrams/service.svg
```

Miter 明确拒绝编造语义信息：它不会自动生成占位 `<title>`、不会将 `#hex` 臆测替换为 CSS 变量名，也不会盲目修改节点框宽度。

## 3. 使用 `miter inspect` 检查真实几何

在归一化后的 `viewBox` 用户单位下读取 Chrome 渲染包围盒、容器内边距、`<defs>` ID 与实际解析字体，并可选输出 PNG 截图：

```bash
npx @judexlabs/miter inspect assets/diagrams/service.svg --json --render-png out/service.png
```

查看 `<text>` 相对于外层 `<rect>` 的 `bbox` 与 `padding`，随后加宽容器框或使用 `<tspan>` 换行，保证四周至少保留 2 个用户单位的内边距。

## 4. 使用 `miter explain` 查看规则详解

直接从编译后的规则目录读取 `Summary`、`Why`、`Implement & Fix`、`Do NOT` 与 `Standards`：

```bash
npx @judexlabs/miter explain miter/diagram/text-bbox-overflow
```

再次运行 `npx @judexlabs/miter check --rendered assets/diagrams/service.svg` 确认退出码为 `0`。

## 下一步

- 在 [场景预设与配置](/zh-cn/docs/profiles-and-config) 中调整预设与忽略规则。
- 在 [CLI 与输出格式](/zh-cn/docs/cli-and-formats) 中查阅全部子命令、标志与 SARIF 2.1.0 结构。
- 在 [MCP 与 Agent 技能](/zh-cn/docs/mcp-and-skills) 中配置编码 Agent。
