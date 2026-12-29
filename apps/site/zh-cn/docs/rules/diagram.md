---
title: 图表与渲染规则（5 条）
description: 全部 5 条 Miter 图表规则详情 — 4 条本地 Chrome getBBox() 渲染几何探针与 1 条静态 non-scaling-stroke 规则。
---

其中 4 条图表规则在本地无头 Chrome/Chromium 沙箱（`@judexlabs/miter-renderer`）中执行，测量归一化至 `viewBox` 用户单位的真实 `getBBox()`、`getScreenCTM()` 与 `getPointAtLength()` 几何数据；另 1 条规则（`non-scaling-stroke`）为静态检查。

### `miter/diagram/edge-crosses-text`

<DocsBadge text="rendered" variant="note" /> <DocsBadge text="warn" variant="caution" /> 适用预设：`diagram`

当连接线（带 `marker-start`/`marker-end`、`data-miter-role="edge"`，或长度 `>= 24` 的 `<line>`/`<polyline>`/开放 `<path>`）沿 `getPointAtLength()` 采样时与 `<text>` 包围盒相交，且两者之间没有不透明底板时发出警告。

- Why：即使节点方框互不碰撞，箭头直接穿过文本标签也会严重破坏可读性。
- Implement & Fix：重新规划连线绕开标签区域、将边标签沿法线方向偏移，或在绘制顺序中于连线与 `<text>` 之间放置不透明 `<rect data-miter-role="backdrop">`。
- Do NOT：
  - 不要在没有底板或偏移的情况下把 `<text>` 标签直接放在描边路径上。
  - 不要全局关闭连线诊断来回避路径布线问题。
- Standards：SVG 2 Path Geometry §getPointAtLength

### `miter/diagram/element-collision`

<DocsBadge text="rendered" variant="note" /> <DocsBadge text="error" variant="danger" /> 适用预设：`diagram`

检测 `diagram` SVG 中非嵌套同级闭合节点（尺寸 `>= 24 x 16` 用户单位）或独立 `<text>` 标签之间超过 `2 x 2` 用户单位的意外渲染重叠。

- Why：生成图表时若累加宽度或间距计算错误，同级方框与文字会直接重叠导致不可读。
- Implement & Fix：运行 `miter inspect` 读取精确渲染包围盒，并使用显式间距（8px 倍数）分离重叠节点。祖先-后代包含关系、画布背景（面积 `>= 85%`）、细分隔线（`min(w, h) <= 4`）以及标记为 `data-miter-role="bg"` 或 `data-miter-role="decor"` 的元素会被自动排除。
- Do NOT：
  - 不要在前景图表节点上滥用 `data-miter-role="bg"` 或 `data-miter-role="decor"` 以屏蔽真实碰撞。
  - 不要指望 `--fix` 盲目自动平移节点，应有意调整布局坐标。
- Standards：SVG 2 Geometry & Bounding Boxes

### `miter/diagram/non-scaling-stroke`

<DocsBadge text="static" variant="note" /> <DocsBadge text="warn" variant="caution" /> <DocsBadge text="autofixable" variant="tip" /> 适用预设：`diagram`

建议在 `diagram` SVG 的带描边几何元素上添加 `vector-effect="non-scaling-stroke"`。

- Why：架构图缩放到窄卡片或移动端视口时，未缩放描边可能变得极细甚至消失；`non-scaling-stroke` 可在任意缩放级别下保持连线与边框清晰。
- Implement & Fix：在 `diagram` SVG 的带描边 `<path>`、`<line>`、`<polyline>`、`<polygon>`、`<rect>`、`<circle>` 与 `<ellipse>` 元素上添加 `vector-effect="non-scaling-stroke"`（跳过 `stroke="none"` 的元素）。`--fix` 会确定性补全该属性。
- Do NOT：
  - 不要在需要等比缩放描边的 `icon` 或 `illustration` 作品上盲目启用 `non-scaling-stroke`。
  - 不要修改有效描边为 `none` 或宽度为 `0` 的元素。
- Standards：SVG 2 Painting §vector-effect

### `miter/diagram/text-bbox-overflow`

<DocsBadge text="rendered" variant="note" /> <DocsBadge text="error" variant="danger" /> 适用预设：`diagram`, `illustration`, `standalone`

在真实渲染的 Chrome DOM 中校验每个 `<text>` / `<tspan>` 是否完整容纳于宿主容器图形（包含其中心点且面积 `< 85%` 画布面积的最小闭合图形）内，要求溢出 `<= 0.5` 用户单位且内边距 `>= 2` 用户单位。

- Why：真实浏览器字体度量（含 CJK 回退字体与粗体字重）与静态字符长度估算存在差异，常导致图表标签溢出节点框。
- Implement & Fix：使用 `miter inspect` 查看标签与宿主框坐标，随后加宽容器框、用 `<tspan>` 换行或调整 `font-size`。背景底板（面积 `>= 85%` 画布面积）与 `<pattern>` 填充矩形不会作为宿主候选。
- Do NOT：
  - 不要在 JavaScript 中用固定每字符像素常量估算文本宽度。
  - 不要为了塞下文本而把图文字号缩到难以辨认，应按 8px 网格加宽节点框。
- Standards：SVG 2 Text Layout & getBBox

### `miter/diagram/viewbox-clipping`

<DocsBadge text="rendered" variant="note" /> <DocsBadge text="error" variant="danger" /> 适用预设：`icon`, `illustration`, `diagram`, `standalone`

在真实渲染的 Chrome DOM 中校验每个可见元素经 `svgRoot.getScreenCTM().inverse().multiply(el.getScreenCTM())` 变换后的 `getBBox()` 是否落在根 `viewBox` 内（容差 `1` 用户单位）。

- Why：变换矩阵、描边与未测量的文字基线经常把图形推到 `viewBox` 之外，导致标签与箭头在视口边缘静默被裁切。
- Implement & Fix：运行 `miter inspect` 读取归一化 `viewBox` 坐标，扩大 `viewBox` 或将越界元素移回界内。被 `<clipPath>` 或 `<mask>` 刻意裁剪以及标注 `data-miter-ignore` 的元素会被豁免。
- Do NOT：
  - 不要仅靠静态属性算术推测经变换或字体排布后的边界。
  - 不要使用 `data-miter-ignore` 屏蔽真正被裁切的标签或图形。
- Standards：SVG 2 Coordinate Systems §getBBox & getScreenCTM
