---
title: 场景预设与配置
description: 在 icon、illustration、diagram 与 standalone 四种预设间选择，理解优先级规则，配置 miter.json 与 data-miter-* 属性。
---

内联网页 SVG 与静态 GitHub README 图形存在相反的工程约束：内联图标需要使用 `currentColor` 或 `var(--*)` 以适配暗色模式，而 GitHub Camo 与 `<img>` 环境会隔离宿主 CSS 自定义属性，必须使用显式 `#hex` 颜色。Miter 通过 4 种场景预设化解这一矛盾。

## 四种预设

| 预设           | 典型用途                           | 颜色策略                                              | 节点预算 | 渲染几何检查                                                                       |
| -------------- | ---------------------------------- | ----------------------------------------------------- | -------- | ---------------------------------------------------------------------------------- |
| `icon`         | 内联 UI 图标                       | `currentColor` / `var(--*)`；`#hex` 报错（`error`）   | `<= 16`  | `viewbox-clipping`                                                                 |
| `illustration` | 内联分层插画                       | `var(--*)`；`#hex` 报错（`error`）                    | `<= 300` | `viewbox-clipping`, `text-bbox-overflow`                                           |
| `diagram`      | 架构图与流程图                     | 优先 CSS 变量；`#hex` 警告（`warn`）                  | `<= 500` | `viewbox-clipping`, `text-bbox-overflow`, `element-collision`, `edge-crosses-text` |
| `standalone`   | GitHub README / Camo / `<img>` SVG | 允许显式 `#hex`；禁止 `var(--*)` 与 `<foreignObject>` | `<= 500` | `viewbox-clipping`, `text-bbox-overflow`                                           |

有 3 条基础规则在不同预设下采用不同严重级别：

- `miter/core/defs-id-collision`：在 `icon`、`illustration`、`diagram` 下为 `error`；在 `standalone` 下通用导出 ID 为 `warn`（同一文档内的重复 ID 在所有预设下均为 `error`）。
- `miter/core/expensive-filter`：在 `icon` 或任意带动画元素上为 `error`；在静态 `illustration`、`diagram`、`standalone` 下为 `warn`。
- `miter/core/no-hardcoded-color`：在 `icon` 与 `illustration` 下为 `error`；在 `diagram` 下为 `warn`；在 `standalone` 下禁用（改由 `miter/core/standalone-camo-safe` 负责校验）。

## 预设解析优先级

Miter 按以下严格降序解析每个 SVG 的预设，并在 `profileSource` 中记录生效来源：

1. CLI 标志或 MCP 参数（`flag`）：CLI 中的 `--profile <name>` 或 MCP 工具中的 `profile`。
2. 根元素属性（`attribute`）：`<svg data-miter-profile="standalone">`。
3. 配置文件通配符（`config`）：`miter.json` 中 `profiles` 的首个匹配项。
4. 确定性启发式推断（`inferred`）：
   - 包含 `<text>` 或 `<marker>` 时推断为 `diagram`。
   - 否则若存在合法 `viewBox` 且 `max(width, height) <= 48`、基础几何图元（`path`、`rect`、`circle`、`ellipse`、`line`、`polyline`、`polygon`）不超过 `24` 个时推断为 `icon`。
   - 其余情况推断为 `illustration`。

::: info 显式标注 standalone SVG
启发式推断永远不会自动选择 `standalone`，因为静态 README 图形与内联 `illustration` 或 `diagram` 在结构上几乎一致。请显式标注 `data-miter-profile="standalone"` 或在 `miter.json` 中匹配其路径。
:::

## `miter.json` 配置结构

默认情况下，Miter 在当前工作目录查找 `miter.json`（可通过 `--config <path>` 或 MCP `configPath` 覆盖）。Schema 启用严格校验，未知的顶层键或规则覆盖键会返回退出码 `2`。

```json
{
  "profiles": {
    "assets/icons/**/*.svg": "icon",
    "assets/diagrams/**/*.svg": "diagram",
    "profile/**/*.svg": "standalone"
  },
  "rules": {
    "miter/core/coordinate-precision": {
      "severity": "warn",
      "decimals": 2
    },
    "miter/core/node-budget": {
      "maxNodes": 24
    },
    "miter/diagram/non-scaling-stroke": "off"
  },
  "ignore": ["dist/**", "node_modules/**"]
}
```

### 顶层字段

- `profiles`：POSIX glob 到 `"icon" | "illustration" | "diagram" | "standalone"` 的映射表。
- `rules`：规则 ID 到简写级别（`"off" | "warn" | "error"`）或严格覆盖对象的映射表。对象支持以下可选字段：
  - `severity`：`"off" | "warn" | "error"`。
  - `decimals`：`0` 到 `10` 的整数（用于 `miter/core/coordinate-precision`，默认 `2`）。
  - `maxNodes`：`>= 1` 的整数（用于 `miter/core/node-budget`）。
- `ignore`：目标发现阶段要排除的 POSIX glob 数组。

非法 glob 语法（空串、首尾空白、空字节或未闭合的 `[...]` / `{...}`）会在配置解析阶段直接报错。

## 结构化数据属性

仅在需要澄清图表语义时少量使用，切勿用于屏蔽真实缺陷：

- `data-miter-profile="icon|illustration|diagram|standalone"`：在根 `<svg>` 上固定预设。
- `data-miter-role="bg|backdrop|decor|edge|node"`：澄清元素在渲染几何检查中的角色：
  - `bg` / `decor`：从前景节点 `element-collision` 碰撞检测中排除。
  - `backdrop`：在 `edge-crosses-text` 中识别为连线与 `<text>` 之间的不透明遮挡底板。
  - `edge`：显式将路径标记为连接线以供 `edge-crosses-text` 采样检测。
  - `node`：标记前景图表节点。
- `data-miter-ignore`：将纯装饰元素排除出渲染裁剪、溢出与碰撞启发式检查。严禁用于掩盖真正被裁切的文字或重叠节点。
- `data-motion="ambient"`：为确有意图的环境型持续图标动效提供 `miter/motion/no-unbounded-infinite-loop` 显式豁免。
- `data-miter-scope="m-<6hex>"`：由 `miter fix` 自动维护，用于生成带作用域的 CSS `@media (prefers-reduced-motion: reduce)` 规则。
