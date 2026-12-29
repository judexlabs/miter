---
title: 规则参考
description: 全部 20 条激活 Miter 规则的完整索引 — 10 条基础静态规则、5 条动效规则与 5 条图表及渲染几何规则。
---

Miter 执行 <UpstreamCount source="miter" metric="rules" /> 条激活规则，全部由 `specs/` 下的单一 Markdown 规范与强制 `pass`/`fail` 夹具编译生成：包含 <UpstreamCount source="miter" metric="staticRules" /> 条静态规则（AST、CSS 与路径检查）和 <UpstreamCount source="miter" metric="renderedRules" /> 条渲染几何探针，其中 <UpstreamCount source="miter" metric="autofixRules" /> 条支持安全确定性自动修复。

## 规则分类

<DocsCardGrid>
  <DocsCard title="基础规则（10 条）" icon="approve-check" href="/zh-cn/docs/rules/core">

<DocsBadge text="静态 · AST 与安全" variant="note" /> `viewBox`、坐标精度、`<defs>` ID 冲突、颜色策略、嵌入安全、节点预算、无障碍、滤镜、`<foreignObject>` 与 GitHub Camo 兼容性。

</DocsCard>
  <DocsCard title="动效规则（5 条）" icon="sun" href="/zh-cn/docs/rules/motion">

<DocsBadge text="静态 · CSS 与 SMIL" variant="tip" /> `transform-box`、`prefers-reduced-motion`、合成器属性、`pathLength="1"` 与受限图标循环动画。

</DocsCard>
  <DocsCard title="图表与渲染规则（5 条）" icon="magnifier" href="/zh-cn/docs/rules/diagram">

<DocsBadge text="4 渲染 + 1 静态" variant="caution" /> 真实 Chrome `getBBox()` 裁剪、文字溢出、节点碰撞、连线穿越文字与 `non-scaling-stroke`。

</DocsCard>
</DocsCardGrid>

## 通过 CLI 或 MCP 查询规则

```bash
miter explain miter/diagram/text-bbox-overflow
```

已接入的编码 Agent 可通过 `miter_explain_rule` 读取同一份编译规范，或使用 `miter_list_rules` 按条件筛选。

## 全部规则一览

<RuleIndexTable source="miter" locale="zh-cn" />

## 按预设区分严重级别

以下 3 条基础规则在不同预设下使用不同严重级别，但保持同一规则 ID：

- `miter/core/defs-id-collision`：在 `icon`、`illustration`、`diagram` 下为 `error`；在 `standalone` 下通用导出 ID 为 `warn`（文档内重复 ID 仍为 `error`）。
- `miter/core/expensive-filter`：在 `icon` 或任意动画元素上为 `error`；在静态 `illustration`、`diagram`、`standalone` 下为 `warn`。
- `miter/core/no-hardcoded-color`：在 `icon` 与 `illustration` 下为 `error`；在 `diagram` 下为 `warn`；在 `standalone` 下不启用（改由 `miter/core/standalone-camo-safe` 校验）。
