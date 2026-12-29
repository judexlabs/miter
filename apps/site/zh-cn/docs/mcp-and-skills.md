---
title: MCP 与 Agent 技能
description: 将 Miter 的 7 个 stdio MCP 工具、热复用 Chrome 会话池、svg-craft 创作技能、icon-motion 动效技能与 miter 验证技能接入编码 Agent。
---

Miter 随 7 工具 stdio MCP 服务（`miter mcp`）一并提供三个互补的 `agentskills.io` 技能：

- `svg-craft`（创作工艺技能）：由 `scripts/build-specs.ts` 从 `specs/rules/**` 确定性编译生成，帮助 Agent 在首轮生成即遵循几何、动效与 Camo 安全不变量。
- `icon-motion`（图标动效编排技能）：引导 Agent 检查图元 `getBBox()`、编写 `MotionRecipe` v1、调用 `miter_animate` 编译并通过 `miter_verify_motion` 审查多帧拼图 PNG。
- `miter`（工具验证技能）：引导 Agent 走通闭环流程：选择预设、运行 `miter_check`、预览安全修复 `miter_fix`、使用 `miter_inspect` 查看渲染包围盒、解释规则并重新校验。

## 7 个 MCP 工具

| 工具                  | 参数                                                                                           | 行为                                                                                                                                            |
| --------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `miter_check`         | `path` 或 `svg`、`profile?`、`mode?`（`auto` \| `static` \| `rendered`）、`configPath?`        | 审计静态规则与可选渲染规则。`mode: "auto"` 在缺少 Chrome 时以 `CHROME_UNAVAILABLE` 跳过渲染规则；`mode: "rendered"` 以 `MTR-ENV-001` 失败关闭。 |
| `miter_fix`           | `path` 或 `svg`、`profile?`、`write?`（默认 `false`）、`mode?`、`configPath?`                  | 应用 6 项安全确定性自动修复并重新校验。返回 `changed`、`wrote`、`appliedRules`、`svg` 与 `report`。                                             |
| `miter_inspect`       | `path` 或 `svg`、`profile?`、`configPath?`                                                     | 启动或复用热 Chrome 会话，返回 `schemaVersion: 1`、`viewBox`、`elements`、`defsIds` 与 `resolvedFonts`。                                        |
| `miter_explain_rule`  | `ruleId`                                                                                       | 返回编译后的 `Summary`、`Why`、`Implement & Fix`、`Do NOT` 与 `Standards` 元数据。                                                              |
| `miter_list_rules`    | `profile?`、`category?`（`core` \| `motion` \| `diagram`）、`layer?`（`static` \| `rendered`） | 列出匹配筛选条件的激活规则。                                                                                                                    |
| `miter_animate`       | `path`/`svg` 或 `pack`+`icon`、`preset?`、`recipe?`、`trigger?`、`write?`                      | 使用通用预设、`MotionRecipe` v1 或用户已安装的 `@judexlabs/miter-<pack>` 编译纯 SVG 动效并执行静态图标合规校验。                                |
| `miter_verify_motion` | `path` 或 `svg`、`frames?`、`tolerance?`、`renderFilmstrip?`、`filmstripOut?`                  | 在本地 Chrome 中拨动 CSS Web Animations 采样时间戳，检测缺动画/越界裁切/空转，并可选返回或保存多帧拼图 PNG。                                    |

调用 `miter_check`、`miter_fix` 与 `miter_inspect` 时，必须且只能提供 `path` 或内联 `svg` 之一。

::: warning miter_fix 的安全默认值
向 `miter_fix` 传入 `path` 时，`write` 默认为 `false`（仅预览）。需要原子写回磁盘时必须显式传递 `write: true`。未提供 `path` 却传入 `write: true` 会被拒绝；若渲染检查被 `MTR-ENV-001` 阻塞，同样不会写入磁盘。
:::

## 热复用 Chrome 会话池

不同于每次调用都启停浏览器的 CLI 单次命令，`miter mcp` 使用串行化的 `WarmSessionManager`：

- 在首次触发渲染检查或 `miter_inspect` 时延迟启动 Chrome。
- 通过 FIFO 队列串行化并发 MCP 调用，避免多个页面导航或视口覆盖相互竞争。
- 在连续编辑期间保持浏览器常驻；空闲 60 秒（`60_000` 毫秒）后由 `unref()` 定时器自动关闭。
- 遇到非 `ChromeUnavailableError` 的运行时异常时丢弃并重建会话。
- 在 MCP 关闭时优雅退出浏览器并清理临时 `userDataDir`。

## 推荐闭环工作流

1. 使用 `svg-craft` 创作：遵循预设颜色策略、`viewBox`、`transform-box` 与无障碍语义。
2. 调用 `miter_check` 审计：当意图存在歧义（尤其是 README/Camo 场景的 `standalone`）时显式传入 `profile`。
3. 预览并应用 `miter_fix`：先不传 `write` 预览安全修改，确认后再传 `write: true` 持久化。
4. 调用 `miter_inspect` 排查几何：针对 `viewbox-clipping`、`text-bbox-overflow`、`element-collision` 或 `edge-crosses-text`，先读取 `viewBox` 用户单位下的精确 `bbox` 与 `padding` 再调整坐标。
5. 解释并复验：对 `Do NOT` 边界有疑问时调用 `miter_explain_rule`，调整完毕后再次运行 `miter_check` 直至通过。

## 规范到技能一致性

切勿手动编辑 `specs/dist/catalog.json` 或 `plugins/miter/skills/svg-craft/**`。请编辑 `specs/rules/**` 下的源 Markdown 并运行 `node scripts/build-specs.ts`（CI 中会运行 `--check` 确保零漂移）。
