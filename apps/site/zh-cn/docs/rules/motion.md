---
title: 动效规则（5 条）
description: 全部 5 条静态 Miter 动效规则详情，涵盖合成器属性、无界循环动画、pathLength 归一化、减弱动效与 transform-box。
---

全部 5 条动效规则使用 `css-tree` 与 `domhandler` 静态分析 CSS 样式表、内联样式以及 SMIL `<animate*>` 元素。

### `miter/motion/no-layout-property-animation`

<DocsBadge text="static" variant="note" /> <DocsBadge text="error" variant="danger" /> 适用预设：`icon`, `illustration`, `diagram`

在 `icon`、`illustration` 与 `diagram` 预设中禁止通过 CSS 动画、过渡或 SMIL `<animate*>` 动画修改 SVG 几何或布局属性（`width`、`height`、`x`、`y`、`cx`、`cy`、`r`、`d`、`font-size`）。

- Why：动画化几何属性会迫使主线程在每一帧重算 SVG 几何、使包围盒失效并触发重绘，无法交由合成器执行（`transform` 与 `opacity`）。
- Implement & Fix：将 `width`/`height`/`x`/`y`/`r` 动画替换为 `transform: translate(...)` / `scale(...)`（配合 `transform-box: fill-box`）或 `opacity`。在 `standalone` SVG 中，配备 `prefers-reduced-motion` 回退的纯 SMIL 属性动画被允许。
- Do NOT：
  - 不要在网页 UI 的 `icon`、`illustration` 或 `diagram` SVG 中动画化 `d`、`width`、`height`、`x`、`y`、`cx`、`cy`、`r` 或 `font-size`。
  - 不要发布缺少 `prefers-reduced-motion` 回退的 SMIL `<animate>`。
- Standards：CSS Animations & Compositor-Only Properties · Web Animations API

### `miter/motion/no-unbounded-infinite-loop`

<DocsBadge text="static" variant="note" /> <DocsBadge text="warn" variant="caution" /> 适用预设：`icon`

当 `icon` SVG 运行无条件的 `infinite` CSS 或 SMIL 动画，且未限定交互状态（`:hover`、`:focus`、`:focus-visible`、`[data-state]`、`[aria-*]`）或未显式标记 `data-motion="ambient"` 时发出警告。

- Why：常驻的无限循环图标动画会分散用户注意力、违反 WCAG 2.2 SC 2.2.2 对非必要持续运动的约束，并增加空载功耗。
- Implement & Fix：将图标动画限定在用户交互状态（如 `.icon-btn:hover .part`、`[data-state="active"] .part`），改用有限播放次数（`1`–`3`），或对确有意图的环境指示器显式声明 `data-motion="ambient"`。
- Do NOT：
  - 不要在静态工具栏或导航图标上挂载无条件的 `animation: ... infinite` 循环。
  - 不要把 `data-motion="ambient"` 当作装饰性 UI 图标的通用绕过手段。
- Standards：WCAG 2.2 SC 2.2.2 Pause, Stop, Hide

### `miter/motion/require-path-length-one`

<DocsBadge text="static" variant="note" /> <DocsBadge text="warn" variant="caution" /> 适用预设：`icon`, `illustration`, `diagram`, `standalone`

建议在使用描边绘制/揭示动画（`stroke-dashoffset` 收敛至 `0` 或从 `0` 展开）的路径上添加 `pathLength="1"`，同时跳过重复虚线（marching-ants）循环动画。

- Why：硬编码像素路径长度（如 `stroke-dasharray: 47.12`）的绘制动画会在路径几何修改后静默失准；设置 `pathLength="1"` 可将 `stroke-dasharray` 与 `stroke-dashoffset` 归一化至 `[0, 1]`。多段重复虚线滚动动画依赖显式用户单位虚线节奏，不应被标记。
- Implement & Fix：对绘制/揭示类描边动画，在 `<path>`（或形状）上添加 `pathLength="1"` 并归一化 `stroke-dasharray: 1` 与 `stroke-dashoffset: 1` → `0`。保留 marching-ants 虚线滚动动画的用户单位多段 `stroke-dasharray`。
- Do NOT：
  - 不要向已有动画盲目自动修复 `pathLength="1"`——改写用户单位 `stroke-dasharray` / `stroke-dashoffset` 取决于真实路径长度与作者意图。
  - 不要将重复虚线 marching-ants 循环误标为缺少 `pathLength="1"`。
- Standards：SVG 2 Paths §pathLength

### `miter/motion/require-reduced-motion`

<DocsBadge text="static" variant="note" /> <DocsBadge text="error" variant="danger" /> <DocsBadge text="autofixable" variant="tip" /> 适用预设：`icon`, `illustration`, `diagram`, `standalone`

当 SVG 包含 CSS 动画、过渡或 SMIL `<animate*>` 元素时，要求提供 `@media (prefers-reduced-motion: reduce)` 覆盖。

- Why：对动效敏感的用户依赖系统的减弱动效偏好来抑制持续、视差或大位移 SVG 动画，同时保留图形本身的可读信息。
- Implement & Fix：为动画选择器补充 `@media (prefers-reduced-motion: reduce)` 规则（`animation: none; transition: none;`）。`--fix` 仅处理 CSS 动效：在根 `<svg>` 写入 `data-miter-scope="m-<6hex>"` 并注入 `[data-miter-scope="m-<6hex>"] ...` 作用域规则（绝不生成裸 `* { ... }`）。对于 SMIL `<animate*>` 元素，`--fix` 不会改动 SVG；建议将纯装饰动效归入 `.motion-only` 并在 `@media (prefers-reduced-motion: reduce)` 下仅隐藏 `.motion-only`。
- Do NOT：
  - 不要注入会污染宿主网页的全局裸 `* { animation: none !important; }` CSS。
  - 不要在 SMIL 宿主形状承载关键静态几何时对其使用 `display: none`。
- Standards：Media Queries Level 5 §prefers-reduced-motion · WCAG 2.2 SC 2.3.3 Animation from Interactions

### `miter/motion/require-transform-box`

<DocsBadge text="static" variant="note" /> <DocsBadge text="error" variant="danger" /> <DocsBadge text="autofixable" variant="tip" /> 适用预设：`icon`, `illustration`, `diagram`, `standalone`

当 CSS 动画或过渡在 SVG 元素上针对 `transform` 时，要求声明 `transform-box: fill-box`（或显式 `transform-box: view-box`）。

- Why：SVG 元素默认相对于整个 `viewBox`（`view-box`）解析 `transform-origin`，而非元素自身包围盒。若未声明 `transform-box: fill-box`，围绕 `center` 旋转或缩放图标部件会导致其绕整个画布公转。
- Implement & Fix：在动画 SVG 元素上配合 `transform-origin` 补充 `transform-box: fill-box;`（确需相对画布旋转时显式声明 `transform-box: view-box;`）。仅当目标 CSS 规则块唯一确定时，`--fix` 才会自动插入 `transform-box: fill-box`。
- Do NOT：
  - 不要在使用百分比 `transform-origin` 对 `rotate()`、`scale()` 或 `skew()` 做动画时省略 `transform-box`。
  - 不要覆盖显式声明的 `transform-box: view-box`。
- Standards：CSS Transforms Module Level 1 §transform-box
