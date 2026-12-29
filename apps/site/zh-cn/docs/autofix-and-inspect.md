---
title: 安全修复与几何检查
description: 了解 Miter 确定性自动修复的 6 条规则、明确拒绝编造的边界，以及 miter inspect 的 Chrome getBBox() 报告字段。
---

在运行 `miter fix`（或 MCP `miter_fix`）时，Miter 会执行保守且幂等的源码修改。所有修复按固定顺序运行，完整保留语义化 `data-*` 属性，并在修复后立即对结果重新审计。

## 6 项安全确定性自动修复

1. `miter/core/require-viewbox`：当根 `<svg>` 缺少合法 `viewBox` 但声明了显式正数 `width` 与 `height`（允许可选 `px` 后缀）时，插入 `viewBox="0 0 <width> <height>"`。
2. `miter/core/coordinate-precision`：通过 `svg-pathdata` 将几何属性（`viewBox`、`x`、`y`、`x1`、`y1`、`x2`、`y2`、`cx`、`cy`、`r`、`rx`、`ry`、`width`、`height`、`points`）与 `<path d="...">` 命令坐标四舍五入至 `decimals` 位小数（默认 `2`），去掉尾随零且拒绝将正数 `viewBox`/`width`/`height` 舍入为 `0`。
3. `miter/core/defs-id-collision`：使用基于相对路径（或内联内容）计算的确定性 `m-<6hex>-` 前缀重命名文档内重复 ID 及通用导出 ID（`clip0`、`clipPath1`、`paint0_linear`、`filter0_d`、`grad1`、`mask0`、`Layer_1`），同步更新 `url(#id)`、`href="#id"`、`xlink:href="#id"` 与 `<style>` 引用；已匹配 `^m-[0-9a-f]{6}-` 的 ID 会被跳过以保证严格幂等。
4. `miter/motion/require-transform-box`：对动画目标为 `transform`、且未声明有效 `transform-box` 的单选择器非通配 CSS 规则块插入 `transform-box: fill-box;`。
5. `miter/motion/require-reduced-motion`（仅限 CSS 动效）：在根 `<svg>` 上写入 `data-miter-scope="m-<6hex>"`，并注入作用域化的 `@media (prefers-reduced-motion: reduce)` 规则 `svg[data-miter-scope="m-<6hex>"] ...`，绝不输出全局裸 `* { ... }`。
6. `miter/diagram/non-scaling-stroke`：在 `diagram` SVG 中，为有效描边激活且未被 CSS `vector-effect` 控制的几何图形添加 `vector-effect="non-scaling-stroke"`。

## 明确拒绝项（`--fix` 绝不臆测）

宁可留给作者确认，也不制造破坏性改动：

- 绝不杜撰 `<title>` 或 `aria-label` 文案：`miter/core/require-a11y-semantics` 不会自动插入占位标题。
- 绝不臆测 CSS 语义颜色变量：`miter/core/no-hardcoded-color` 不会把 `#hex` 替换为编造的 `var(--*)` 名称。
- 绝不盲目写入 `pathLength="1"`：`miter/motion/require-path-length-one` 不会改写用户单位的 `stroke-dasharray` / `stroke-dashoffset`，也不会触碰循环虚线（marching-ants）动效。
- 绝不隐藏 SMIL 宿主元素：`miter/motion/require-reduced-motion` 不会修改 SMIL `<animate*>` 元素，以免用 `display: none` 藏掉必要的静态几何图形。
- 绝不凭空编造 `viewBox`：缺少正数 `width`/`height` 或使用百分比尺寸时跳过修复。
- 绝不盲目平移图表节点：渲染几何问题（`viewbox-clipping`、`text-bbox-overflow`、`element-collision`、`edge-crosses-text`）需结合 `miter inspect` 的坐标结果有意调整布局。

::: info 环境失败保护
当 `miter fix` 在 `--rendered` 或 `--strict-env` 模式下遇到 Chrome 不可用（`MTR-ENV-001`）时，Miter 会跳过写入磁盘，避免静默保存未经渲染校验的修改。
:::

## Chrome 几何检查（`miter inspect`）

`miter inspect` 在无头 Chrome 中挂载 SVG（`icon`/`illustration`/`diagram` 使用中性 HTML；`standalone` 使用 `image/svg+xml`），等待 `document.fonts.ready` 后计算归一化至 `viewBox` 用户单位的 `getBBox()`、`getScreenCTM()` 与宿主容器包围关系。

```bash
npx @judexlabs/miter inspect assets/diagrams/arch.svg --json --render-png out/arch.png
```

### JSON 输出字段（`schemaVersion: 1`）

| 字段                        | 说明                                                                                                                                                          |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `schemaVersion`             | 固定为 `1`。                                                                                                                                                  |
| `file`                      | 相对工作目录的展示路径。                                                                                                                                      |
| `profile` / `profileSource` | 解析后的预设与生效优先级来源（`flag`、`attribute`、`config`、`inferred`）。                                                                                   |
| `viewBox`                   | 解析后的根 `{ x, y, width, height }`，无合法 `viewBox` 时为 `null`。                                                                                          |
| `elements`                  | 可见元素列表：包含 `tag`、可选 `id`、`selector`、可选 `role`、`ignored`、归一化 `bbox`、可选 `parentBox` 与可选 `padding`（`{ top, right, bottom, left }`）。 |
| `defsIds`                   | `<defs>` 中发现的 ID 列表。                                                                                                                                   |
| `resolvedFonts`             | 浏览器在渲染文本时实际解析使用的字体族列表。                                                                                                                  |
| `pngPath`                   | 仅在传入 `--render-png <out.png>` 时返回；已写入 PNG 的绝对路径（`deviceScaleFactor: 1`）。                                                                   |

在 MCP 模式下，`miter_inspect` 返回相同的结构化 JSON 字段，且不会向磁盘写入 PNG 文件。
