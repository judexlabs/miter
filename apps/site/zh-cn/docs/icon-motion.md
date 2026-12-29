---
title: SVG 动效与图标包
description: 使用 @judexlabs/miter-motion 为任意 SVG 注入合规动效，开箱即用 @judexlabs/miter-lucide 中的 32 个精选纯 SVG 动效图标，并通过 Chrome 多帧验收。
---

Miter 在静态 SVG 校验之外，进一步提供由三个解耦包组成的纯 SVG 动效生成与验收体系：

- `@judexlabs/miter-motion`：零运行时依赖、跨环境（Browser、Edge、Node）引擎，定义标准 `MotionRecipe` v1 协议、解析阻尼谐振子弹簧到 CSS `linear(...)` 的求解器、几何指纹器与 10 个通用预设。
- `@judexlabs/miter-lucide`：基于锁定版本 `lucide-static` 编译的独立纯 SVG 动效成品库，首批收录 32 个经多帧验收的高频图标（`MIT AND ISC`）。
- `@judexlabs/miter`：图标集无关的 CLI 与 MCP 服务，提供 `miter animate`、`miter verify-motion` 与 `icon-motion` 编排技能。

你可以前往 [动效图标展厅](/zh-cn/icons) 实时预览全部 32 个图标，并在浏览器内粘贴任意 SVG 试动效。

## 为任意 SVG 加动效

```ts
import { animateSvg } from '@judexlabs/miter-motion';

const result = animateSvg(rawSvg, 'pop', { trigger: 'hover' });
console.log(result.svg);
```

内置 10 个通用结构预设，无需语义标注即可直接用于任意 SVG：`pop`、`draw`、`nudge-right`、`nudge-left`、`nudge-up`、`nudge-down`、`shake`、`stagger`、`spin`、`pulse`。

每份编译输出均以 0 error / 0 warning 通过 `miter check --profile icon`：

- 在基础部件规则与外部触发规则上显式声明 `transform-box: fill-box`（或 `view-box`）。
- 使用 `data-state="active"` 配合 `:hover`、`:focus-visible` 与可选 `.miter-trigger` 父级联动。
- 对 `draw` 轨道自动标注 `pathLength="1"` 与归一化 `[0, 1]` 的 `stroke-dasharray` / `stroke-dashoffset`。
- 保留原有合法无障碍属性，否则默认补齐 `aria-hidden="true" focusable="false"`。
- 在 `@media (prefers-reduced-motion: reduce)` 中逐字镜像全部触发选择器。

## 使用精选 Lucide 图标

```ts
// 单图标按需树摇导入
import { bell } from '@judexlabs/miter-lucide/bell';

// 或传入原始 Lucide SVG 字符串，按归一化 2 位小数几何指纹自动匹配语义配方
import { animateLucideSvg } from '@judexlabs/miter-lucide';

const res = animateLucideSvg(rawBellSvg, { fallbackPreset: 'pop' });
// res.match === 'curated', res.iconName === 'bell'
```

未收录的自定义 SVG 默认降级到 `fallbackPreset`（默认 `'pop'`），传 `fallbackPreset: false` 时返回 `null`。别名（例如 `trash-2`）会透明解析至规范条目（`trash`）。

## MotionRecipe v1 协议契约

`MotionRecipe` v1 是框架无关的 JSON 协议，可同时忠实编译到纯 CSS `linear(...)` 与 React 弹簧运行时：

- 仅允许合成器安全属性：`rotate`、`translateX`、`translateY`、`scale`、`scaleX`、`scaleY`、`skewX`、`skewY`、`opacity` 与 `draw`（`[0, 1]`）。布局属性（`d`、`width`、`height`、`x`、`y`、`cx`、`cy`、`r`、`fontSize`）会在校验层直接拒绝。
- 枢轴坐标契约：归一化 `{ x, y }`（`[0, 1]`）对应 `transform-box: fill-box`；画布坐标 `{ x, y, space: "viewBox" }` 必须显式搭配 `transformBox: "view-box"`。
- 结构化缓动：语义 Token（`snappy`、`tactile`、`smooth`、`ease-out`、`ease-in-out`、`linear`）、`cubic-bezier`、`{ type: "spring", visualDuration, bounce }`（`visualDuration` 单位为秒）以及 `{ type: "spring-physics", stiffness, damping, mass? }`。
- 无限循环纪律：`trigger: "mount"` 严禁 `infinite`（上限 `3` 次）；`trigger: "ambient"` 自动标注 `data-motion="ambient"`，仅用于 `loader-circle` 等真实持续指示器。

## Chrome 多帧动效验收

静态 XML 检查无法发现旋转或位移中途超出 `viewBox` 的裁切。使用 `miter verify-motion`（或 MCP `miter_verify_motion`）可在无头 Chrome 中暂停并拨动 `svg.getAnimations({ subtree: true })` 采样帧：

- `MTR-MOTION-001`：未检测到任何激活的 CSS 动画。
- `MTR-MOTION-002`：任意采样帧中图元变换后的包围盒超出 `viewBox` 容差。
- `MTR-MOTION-003`：跨帧未检测到有效的 transform、opacity 或 `stroke-dashoffset` 变化。
