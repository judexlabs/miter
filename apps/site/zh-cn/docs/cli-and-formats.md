---
title: CLI 与输出格式
description: 完整参考全部 7 个 Miter CLI 子命令、标志、退出码、Compact 输出、JSON v1 与 SARIF 2.1.0 报告格式。
---

`miter` 可执行文件（`@judexlabs/miter`）提供 7 个子命令，以及 `-h`/`--help` 与 `-v`/`--version`。

## 子命令

```text
miter check <paths...> [options]
miter fix <paths...> [options]
miter inspect <file> [options]
miter animate [file] [options]
miter verify-motion <file> [options]
miter explain <rule-id>
miter mcp
```

- `check`：审计一个或多个 SVG 文件、glob 或目录，不修改磁盘。
- `fix`：执行 6 项安全确定性自动修复，除非传入 `--dry-run` 否则原子写回磁盘，并立即对结果重新审计。若渲染检查被 `MTR-ENV-001` 阻塞，则跳过写入磁盘。
- `inspect`：启动本地 Chrome/Chromium，打印归一化 `viewBox` 用户单位下的几何信息、`<defs>` ID 与实际解析字体，并可选保存 PNG 截图。
- `animate`：使用通用预设、`MotionRecipe` v1 JSON 或用户已安装的 `@judexlabs/miter-<pack>` 图标包（`--pack` + `--icon`）编译纯 SVG 动效并检查静态合规。
- `verify-motion`：在本地 Chrome 中拨动 CSS Web Animations 采样帧，检测缺动画（`MTR-MOTION-001`）、中途裁切（`MTR-MOTION-002`）与空转动画（`MTR-MOTION-003`），支持 `--filmstrip-png`。
- `explain`：打印编译后的规则目录条目（`Summary`、`Why`、`Implement & Fix`、`Do NOT` 与 `Standards`）。
- `mcp`：启动 7 工具 stdio MCP 服务。

## 命令行标志

所有带值标志同时支持 `--flag value` 与 `--flag=value`。可使用 `--` 终止选项解析，以便传入以 `-` 开头的路径。

| 标志                     | 适用子命令                                 | 说明                                                                                                          |
| ------------------------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `--profile <name>`       | `check`, `fix`, `inspect`                  | 覆盖预设：`icon`、`illustration`、`diagram` 或 `standalone`。                                                 |
| `--static-only`          | `check`, `fix`                             | 仅运行静态 AST/CSS/路径规则，跳过浏览器发现并将渲染规则标记为 `STATIC_ONLY`。不可与 `--rendered` 同用。       |
| `--rendered`             | `check`, `fix`                             | 强制要求 Chrome 渲染检查；缺少 Chrome 时以 `MTR-ENV-001`（退出码 `2`）失败关闭。不可与 `--static-only` 同用。 |
| `--strict-env`           | `check`, `fix`                             | 在 `auto` 模式下若 Chrome 不可用，则同样以 `MTR-ENV-001`（退出码 `2`）失败关闭。                              |
| `--format <fmt>`         | `check`, `fix`                             | 输出格式：`compact`（默认）、`json` 或 `sarif`。                                                              |
| `--config <path>`        | `check`, `fix`, `inspect`                  | 指定 `miter.json` 配置文件路径。                                                                              |
| `--max-warnings <n>`     | `check`, `fix`                             | 非负整数警告上限；超过 `n` 条警告时返回退出码 `1`。                                                           |
| `--dry-run`              | `fix`                                      | 计算并报告安全自动修复结果，不修改文件。                                                                      |
| `--json`                 | `inspect`                                  | 将 JSON v1 几何报告输出到标准输出。                                                                           |
| `--render-png <out.png>` | `inspect`                                  | 按 SVG 自然尺寸（`deviceScaleFactor: 1`）截取 PNG 并写入 `<out.png>`。                                        |
| `-h`, `--help`           | 顶层、`check`、`fix`、`inspect`、`explain` | 显示用法并以退出码 `0` 结束。（`mcp` 会忽略 CLI 参数并直接启动 stdio 服务。）                                 |
| `-v`, `--version`        | 根命令                                     | 输出包版本并以退出码 `0` 结束。                                                                               |

## 退出码

| 退出码 | 含义                                                                                                                                                   |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `0`    | 通过：无致命错误、无规则错误，且警告数量未超过 `--max-warnings`。                                                                                      |
| `1`    | 校验失败：存在一条或多条规则错误，或警告数量超出 `--max-warnings`。                                                                                    |
| `2`    | 致命或运行错误：未知命令/选项、非法标志值、无法读取或非法的 `miter.json`、`MTR-PARSE-001`、`explain` 未知规则 ID、写入失败或失败关闭的 `MTR-ENV-001`。 |

## 输出格式

### Compact（默认）

按行号、列号与规则 ID 排序的单行诊断，随后列出被跳过规则（`STATIC_ONLY` 或 `CHROME_UNAVAILABLE`）与统计汇总：

```text
assets/diagrams/pipeline.svg:14:5 error miter/motion/require-transform-box (path.spinner) Missing transform-box declaration on animated SVG element.
assets/diagrams/pipeline.svg:28:3 error miter/diagram/text-bbox-overflow (text#worker-label) Rendered <text> overflows host container <rect#worker-box> by 6.4 user units.
1 file(s), 2 error(s), 0 warning(s), 0 info(s)
```

在 `fix --format compact` 下，发生改动的文件会前置 `Fixed <file> (applied: ...)` 或 `Would fix <file> (applied: ...)` 行。

### JSON v1（`--format json`）

输出包含 `schemaVersion: 1`、`verdicts`、`fatal`、`summary` 以及可选 `environment` 字段的结构化 JSON：

```json
{
  "schemaVersion": 1,
  "verdicts": [
    {
      "file": "assets/diagrams/pipeline.svg",
      "profile": "diagram",
      "profileSource": "inferred",
      "diagnostics": [],
      "skipped": []
    }
  ],
  "fatal": [],
  "summary": { "errors": 0, "warnings": 0, "infos": 0 },
  "environment": { "chromeAvailable": true }
}
```

### SARIF 2.1.0（`--format sarif`）

生成兼容 GitHub Code Scanning 的 SARIF 2.1.0 文档（`https://json.schemastore.org/sarif-2.1.0.json`）：

- 填充 `runs[0].tool.driver.name`（`"miter"`）、`informationUri`（`"https://judexlabs.com"`）与完整规则元数据（出现致命错误时一并包含 `MTR-PARSE-001` / `MTR-ENV-001`）。
- 严重级别映射：`error` → `"error"`、`warn` → `"warning"`、`info` → `"note"`。
- 在 `result.properties` 中保留归一化 POSIX 路径、1-indexed 的 `startLine`/`startColumn`、`selector`、`evidence`、`why`、`fix` 与 `doNot`。
