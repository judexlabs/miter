---
title: 基础规则（10 条）
description: 全部 10 条静态 Miter 基础规则详情，涵盖 viewBox、坐标精度、defs ID 冲突、颜色策略、嵌入安全、节点预算、滤镜、无障碍、foreignObject 与 Camo 兼容性。
---

全部 10 条基础规则运行在零浏览器静态层（`@judexlabs/miter-core`），基于 `htmlparser2`/`domhandler`、`css-tree` 与 `svg-pathdata`。

### `miter/core/coordinate-precision`

<DocsBadge text="static" variant="note" /> <DocsBadge text="warn" variant="caution" /> <DocsBadge text="autofixable" variant="tip" /> 适用预设：`icon`, `illustration`, `diagram`, `standalone`

将几何属性与 `<path d="...">` 坐标的小数位数限制在默认最多 2 位（可通过 `decimals` 配置）。

- Why：设计工具导出的 SVG 往往带有 5–8 位小数（如 `12.345678`），在无视觉收益的情况下显著增加体积、diff 噪声与解析耗时。
- Implement & Fix：将 `viewBox`、`x`、`y`、`x1`、`y1`、`x2`、`y2`、`cx`、`cy`、`r`、`rx`、`ry`、`width`、`height`、`points` 以及 `<path d="...">` 命令坐标四舍五入至 `<= 2` 位小数（移除尾随零）。`--fix` 使用 `svg-pathdata` 进行无损数值截断，不改动路径拓扑或 `data-part` 属性。
- Do NOT：
  - 不要为压缩体积而合并独立 `<path>` 元素或移除 `data-part` / `data-layer` 属性。
  - 不要激进四舍五入 `opacity`、`stroke-opacity`、`fill-opacity`、`offset`、`stdDeviation` 或精度敏感的 `transform` 矩阵系数。
- Standards：SVG 2 Paths & Coordinates

### `miter/core/defs-id-collision`

<DocsBadge text="static" variant="note" /> <DocsBadge text="icon/ill/diag: error · standalone: warn" variant="caution" /> <DocsBadge text="autofixable" variant="tip" /> 适用预设：`icon`, `illustration`, `diagram`, `standalone`

防止文档内重复 ID、跨扫描文件重复 ID 或通用导出 ID（`clip0`、`clipPath1`、`paint0_linear`、`filter0_d`、`grad1`、`mask0`、`Layer_1`）引发的 `<defs>` 与可引用 SVG `id` 冲突。

- Why：内联 SVG 共享同一个 HTML 文档 ID 命名空间。当两个图标或插画都定义了 `id="clip0"` 或 `id="paint0_linear"` 时，`url(#clip0)` 会解析到 DOM 顺序中的第一个元素，导致后续图形静默损坏或消失。
- Implement & Fix：为 ID 加上唯一且具描述性的前缀（例如 `id="hero-bar-clip"`）。文档内重复 ID 在任意预设下均为 `error`；跨文件重复 ID 在内联网页预设（`icon`、`illustration`、`diagram`）下为 `error` 且不针对 `standalone`；`standalone` 下的通用导出 ID 为 `warn`。`--fix` 会使用基于相对路径（或内联内容）计算的确定性前缀 `m-<6hex>-` 重写 `<defs>` 子元素及顶层 `<clipPath>`、`<mask>`、`<pattern>`、`<marker>`、`<linearGradient>`、`<radialGradient>`、`<filter>`、`<symbol>` 的 ID，并同步更新 `url(#id)`、`href="#id"` 与 `xlink:href="#id"` 引用；已匹配 `^m-[0-9a-f]{6}-` 的 ID 会被跳过以保证严格幂等。
- Do NOT：
  - 不要复用通用设计工具导出 ID（`clip0`、`clipPath1`、`paint0_linear`、`filter0_d`、`grad1`、`mask0`、`Layer_1`）。
  - 不要在单文件检查中误报语义清晰且无冲突的自定义 ID（如 `hero-bar-clip` 或 `bp-grid`）。
- Standards：HTML Living Standard §3.2.6.1 id · SVG 2 Document Structure

### `miter/core/expensive-filter`

<DocsBadge text="static" variant="note" /> <DocsBadge text="icon: error · ill/diag/standalone: warn" variant="caution" /> 适用预设：`icon`, `illustration`, `diagram`, `standalone`

标记高开销 SVG 滤镜原语（`feGaussianBlur`、`feTurbulence`、`feDisplacementMap`）以及任何作用于动画元素的 `<filter>`（`icon` 或动画目标为 `error`；静态 `illustration`、`diagram`、`standalone` 为 `warn`）。

- Why：大面积高斯模糊、程序化噪声（`feTurbulence`）与置换贴图会在每帧触发离屏缓冲分配与重绘，与 CSS 或 SMIL 动画叠加时开销尤甚。
- Implement & Fix：在图标上用干净几何或外层容器 CSS `box-shadow` 替代 `<filter>` 阴影；静态发光应通过 `filterUnits` 严格限定边界，并避免将 `<filter>` 挂在 CSS 动画、过渡或 `<animate*>` 目标元素上。
- Do NOT：
  - 不要给 UI `icon` 资产或持续动画图层添加 `<filter>`。
  - 不要在全屏背景上依赖 `feTurbulence` / `feDisplacementMap`。
- Standards：Filter Effects Module Level 1

### `miter/core/no-foreign-object-export`

<DocsBadge text="static" variant="note" /> <DocsBadge text="warn" variant="caution" /> 适用预设：`icon`, `illustration`

当 `icon` 或 `illustration` SVG 中出现 `<foreignObject>` 时发出警告。

- Why：`<foreignObject>` 在 SVG 内部嵌入 HTML 排版引擎，会在不同浏览器、设计工具与 `<img>` 上下文中造成字体度量不一致、裁剪以及矢量导出损坏。
- Implement & Fix：在图标与插画中改用原生 SVG `<text>`、`<tspan>`、`<rect>` 与 `<path>`，或将复杂 HTML UI 移至 `<svg>` 外的 DOM 结构。
- Do NOT：
  - 不要使用 `<foreignObject>` 绘制图标标签、徽章或可移植矢量插画。
  - 不要假设 `<foreignObject>` 内容能在 `<img>` 或导出 PNG/SVG 流程中正确呈现。
- Standards：SVG 2 Embedded Content §foreignObject

### `miter/core/no-hardcoded-color`

<DocsBadge text="static" variant="note" /> <DocsBadge text="icon/ill: error · diag: warn" variant="caution" /> 适用预设：`icon`, `illustration`, `diagram`

在 `icon`、`illustration` 与 `diagram` 预设中禁止硬编码颜色字面量（`#hex`、`rgb()`、`rgba()`、`hsl()`、`hsla()`、`oklch()`、命名颜色）；允许 `none`、`currentColor`、`transparent` 与 `var(--*)`。

- Why：硬编码 `#hex` 填充或描边的内联网页 SVG 会破坏暗色模式、高对比度主题与宿主设计系统 token 继承。在 `standalone`（GitHub Camo / 静态图片）导出中则允许显式 `#hex`。
- Implement & Fix：单色 UI `icon` 使用 `currentColor`；`illustration` 与 `diagram` 使用 CSS 自定义属性（如 `var(--fg)`、`var(--muted)`、`var(--accent)`）并可附带回退值。需要自包含 `#hex` 颜色的静态 README/Camo 导出请设置 `data-miter-profile="standalone"`。
- Do NOT：
  - 不要通过 `--fix` 把 `#hex` 臆测替换为编造的 CSS 变量名。
  - 不要在 `standalone` Camo 安全 SVG 中使用 `var(--*)`（该预设会关闭本规则并改用 `standalone-camo-safe`）。
- Standards：CSS Color 4 · CSS Custom Properties

### `miter/core/no-unsafe-embed`

<DocsBadge text="static" variant="note" /> <DocsBadge text="error" variant="danger" /> 适用预设：`icon`, `illustration`, `diagram`, `standalone`

禁止在 SVG 文档中使用 `<script>` 元素、内联 `on*` 事件属性、`javascript:` URI、外部 `http(s)://` 资源链接与 CSS `@import` 规则。

- Why：内嵌脚本、事件处理器与 `javascript:` URI 在 SVG 内联渲染或直接打开时会引发 XSS 风险；外部 `http(s)://` 引用与 `@import` 会泄露访问元数据、破坏离线或沙箱渲染并触发 CSP 拦截。
- Implement & Fix：移除所有 `<script>`、`on*` 属性（如 `onload`、`onclick`、`onerror`）、`javascript:` href、`@import` 与外部 `http(s)://` 字体或资源链接，改用自包含几何、内联 `<style>` 或本地 `<defs>` `#id` 引用。
- Do NOT：
  - 不要在 SVG 资产内部通过 `http://` 或 `https://` 拉取远程字体、图片或样式表。
  - 不要在静态或内联矢量资产中嵌入交互式 JavaScript。
- Standards：OWASP SVG Security · SVG 2 Scripting & External Resources

### `miter/core/node-budget`

<DocsBadge text="static" variant="note" /> <DocsBadge text="warn" variant="caution" /> 适用预设：`icon`, `illustration`, `diagram`, `standalone`

限制基础几何图元（`path`、`rect`、`circle`、`ellipse`、`line`、`polyline`、`polygon`）数量：`icon <= 16`、`illustration <= 300`、`diagram <= 500`、`standalone <= 500`。

- Why：过多 SVG DOM 节点会膨胀 HTML 与包体积、加重样式与布局重算开销，通常源于未简化的位图矢量化结果或冗余碎片。
- Implement & Fix：在创作工具中简化过密曲线、清除零透明度的无用辅助层或合并静态装饰碎片。仅对确有复杂需求的图表或插画调整 `miter.json` 中的 `rules["miter/core/node-budget"].maxNodes`。
- Do NOT：
  - 不要为了压低节点数而盲目合并不同的 `data-part` 或 `data-layer` 语义分组。
  - 不要在精简图元时误删 `text` 或结构化 `<g>` 语义。
- Standards：Web Performance Core Web Vitals (DOM Size)

### `miter/core/require-a11y-semantics`

<DocsBadge text="static" variant="note" /> <DocsBadge text="warn" variant="caution" /> 适用预设：`icon`, `illustration`, `diagram`, `standalone`

要求根 `<svg>` 显式声明无障碍语义：装饰性 `icon` 须设置 `aria-hidden="true"` 与 `focusable="false"`，或提供 `role="img"` 与非空 `<title>` / `aria-label`；`illustration`、`diagram` 与 `standalone` 须提供 `role="img"` 与非空 `<title>` / `aria-label`。

- Why：缺少显式 ARIA 语义时，读屏器要么跳过关键图表、要么念出原始路径或无标签图形，部分嵌入式引擎还可能将焦点移入装饰图标。
- Implement & Fix：与可见文字配对的装饰性内联图标添加 `aria-hidden="true" focusable="false"`；独立图标、插画、图表与导出资产添加 `role="img"` 及描述性 `<title>` 子元素（可选 `aria-labelledby` 关联）或 `aria-label`。
- Do NOT：
  - 不要通过 `--fix` 自动生成无意义的占位 `<title>` 文案。
  - 不要对缺乏周围文字替代的信息型图表设置 `aria-hidden="true"`。
- Standards：WAI-ARIA Graphics Module · WCAG 2.2 SC 1.1.1 Non-text Content

### `miter/core/require-viewbox`

<DocsBadge text="static" variant="note" /> <DocsBadge text="error" variant="danger" /> <DocsBadge text="autofixable" variant="tip" /> 适用预设：`icon`, `illustration`, `diagram`, `standalone`

要求所有预设的根 `<svg>` 元素都包含合法的 `viewBox` 属性（`minX minY width height`，且 `width` 与 `height` 为正数）。

- Why：缺少 `viewBox` 时，SVG 无法随容器或视口等比例缩放，嵌入 UI、文档或 `<img>` 时会出现裁切或比例失真。
- Implement & Fix：使用正有限尺寸在根 `<svg>` 添加 `viewBox="0 0 <width> <height>"`。当根 `<svg>` 存在显式正数值 `width` 与 `height` 时，`--fix` 会确定性补入 `viewBox="0 0 <width> <height>"`。
- Do NOT：
  - 不要在 `width` 与 `height` 同时缺失或为百分比时凭空编造 `viewBox`，应先检查图形真实边界。
  - 不要设置零或负值的 `viewBox` 宽高。
- Standards：SVG 2 §8.2 viewBox · W3C SVG Accessibility

### `miter/core/standalone-camo-safe`

<DocsBadge text="static" variant="note" /> <DocsBadge text="error" variant="danger" /> 适用预设：`standalone`

通过禁止 `<foreignObject>` 与 CSS `var(--*)` 自定义属性，确保 `standalone` SVG 兼容 GitHub Camo 代理与 `<img>` 环境。

- Why：通过 GitHub Camo 或 HTML `<img>` 渲染时，外部宿主 CSS 自定义属性不存在（`var(--fg)` 会失效或渲染为黑色），且 `<foreignObject>` HTML 子树会被安全隔离策略屏蔽或剔除。
- Implement & Fix：在 `standalone` SVG 中使用显式 `#hex` 调色板（成对浅/深色文件，或使用带 `#hex` 值的 `@media (prefers-color-scheme: dark)`），并用纯 SVG `<text>` / `<tspan>` 替代 `<foreignObject>`。
- Do NOT：
  - 不要在 `standalone` SVG 中引用 `var(--*)` 或使用 `<foreignObject>`。
  - 不要在面向深/浅色 README 嵌入时省略显式背景或前景 `#hex` 填充。
- Standards：GitHub Camo Image Proxy Constraints · SVG 2 Integration (Image Context)
