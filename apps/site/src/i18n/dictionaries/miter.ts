import { SITE_CONFIG } from '@/config/site';
import { MITER_SITE_DATA } from '@/data/site-data';
import type { Locale } from '@/i18n/locales';

const ruleCount = MITER_SITE_DATA.rules.length;
const staticCount = MITER_SITE_DATA.rules.filter((rule) => rule.layer === 'static').length;
const renderedCount = MITER_SITE_DATA.rules.filter((rule) => rule.layer === 'rendered').length;
const autofixCount = MITER_SITE_DATA.autofixRuleIds.length;
const profileCount = MITER_SITE_DATA.profiles.length;
const mcpToolCount = MITER_SITE_DATA.mcpTools.length;

export interface MiterDictionary {
  readonly metaTitle: string;
  readonly metaDescription: string;
  readonly hero: {
    readonly heading: string;
    readonly lead: string;
    readonly installCta: string;
    readonly docsCta: string;
    readonly metaLine: string;
  };
  readonly showcase: {
    readonly heading: string;
    readonly lead: string;
    readonly browseCta: string;
    readonly playgroundCta: string;
    readonly badge: string;
  };
  readonly protocol: {
    readonly heading: string;
    readonly leadBeforeCode: string;
    readonly leadCode: string;
    readonly leadAfterCode: string;
    readonly terminalCommand: string;
    readonly terminalExit: string;
    readonly sampleAria: string;
    readonly exitCodes: {
      readonly '0': { readonly label: string; readonly meaning: string };
      readonly '1': { readonly label: string; readonly meaning: string };
      readonly '2': { readonly label: string; readonly meaning: string };
    };
  };
  readonly capabilities: {
    readonly heading: string;
    readonly pillars: {
      readonly 'dual-layer': {
        readonly badge: string;
        readonly title: string;
        readonly body: string;
      };
      readonly profiles: {
        readonly badge: string;
        readonly title: string;
        readonly body: string;
      };
      readonly 'safe-fix': {
        readonly badge: string;
        readonly title: string;
        readonly body: string;
      };
      readonly 'spec-mcp': {
        readonly badge: string;
        readonly title: string;
        readonly body: string;
      };
    };
    readonly profilesHeading: string;
    readonly profileColumns: {
      readonly profile: string;
      readonly useCase: string;
      readonly colorPolicy: string;
      readonly nodeBudget: string;
      readonly renderedChecks: string;
    };
    readonly profiles: Readonly<
      Record<
        'icon' | 'illustration' | 'diagram' | 'standalone',
        {
          readonly useCase: string;
          readonly colorPolicy: string;
          readonly renderedChecks: string;
        }
      >
    >;
  };
  readonly install: {
    readonly heading: string;
    readonly leadBeforePkg: string;
    readonly pkgCode: string;
    readonly leadAfterPkg: string;
    readonly docsNavAria: string;
    readonly docsLinks: {
      readonly overview: string;
      readonly rules: string;
      readonly profiles: string;
      readonly mcp: string;
    };
  };
  readonly installer: {
    readonly tabsAria: string;
    readonly copyCommand: string;
    readonly copySnippet: string;
    readonly tabCommandAriaSuffix: string;
    readonly tabSecondaryAriaSuffix: string;
    readonly footerNotice: string;
    readonly docsLinkLabel: string;
    readonly tabs: {
      readonly antigravity: {
        readonly label: string;
        readonly commandLabel: string;
        readonly note: string;
      };
      readonly 'claude-code': {
        readonly label: string;
        readonly commandLabel: string;
        readonly note: string;
      };
      readonly codex: {
        readonly label: string;
        readonly commandLabel: string;
        readonly note: string;
      };
      readonly npx: {
        readonly label: string;
        readonly commandLabel: string;
        readonly secondaryLabel: string;
        readonly note: string;
      };
      readonly local: {
        readonly label: string;
        readonly commandLabel: string;
        readonly secondaryLabel: string;
        readonly note: string;
      };
    };
  };
}

export const MITER_DICTIONARY: Readonly<Record<Locale, MiterDictionary>> = {
  en: {
    metaTitle: 'Miter — Precision SVG & Motion Geometry Linter | Judex Labs',
    metaDescription:
      'Catch valid-XML SVGs that clip, overlap, or break theme and motion invariants. Dual-layer static AST + local Chrome getBBox() geometry checks, 4 profiles, 6 safe autofixes, and a 5-tool stdio MCP server.',
    hero: {
      heading: 'Precision SVG & motion geometry verification.',
      lead: 'Miter catches the failure modes traditional SVG linters miss: valid-XML diagrams that clip, overlap, or overflow text in real browsers, plus broken theme, motion, and GitHub Camo invariants across inline web SVGs and standalone exports.',
      installCta: 'Install Miter',
      docsCta: 'Read Miter Docs',
      metaLine: `${SITE_CONFIG.cliVersion} · MIT · ${ruleCount} rules (${staticCount} static / ${renderedCount} rendered) · ${profileCount} profiles · ${autofixCount} autofixes · ${mcpToolCount} MCP tools`,
    },
    showcase: {
      heading: 'Finished works verified by Miter.',
      lead: 'Explore diagrams, theme-adaptive illustrations, and Camo-safe standalone embeds passing static AST checks and headless Chrome getBBox() verification with zero warnings.',
      browseCta: 'Browse all 7 examples',
      playgroundCta: 'Try live Playground',
      badge: '0 errors · 0 warnings',
    },
    protocol: {
      heading: 'Compact CLI verdicts. Full rule explanations.',
      leadBeforeCode: 'Run ',
      leadCode: 'miter check --rendered',
      leadAfterCode:
        ' for deterministic single-line findings across static and Chrome CDP probes, then expand any rule with Summary, Why, Implement & Fix, and Do NOT guidance.',
      terminalCommand: 'miter check --rendered assets/diagrams/pipeline.svg',
      terminalExit: 'exit 1',
      sampleAria: 'Sample miter check compact output and miter explain snippet',
      exitCodes: {
        '0': { label: 'PASS', meaning: 'No blocking errors found.' },
        '1': {
          label: 'FAIL',
          meaning: 'Rule errors reported or --max-warnings threshold exceeded.',
        },
        '2': {
          label: 'FATAL',
          meaning:
            'Parse failure (MTR-PARSE-001), invalid arguments, or fail-closed Chrome error (MTR-ENV-001).',
        },
      },
    },
    capabilities: {
      heading: 'Verify real geometry, not just valid XML.',
      pillars: {
        'dual-layer': {
          badge: `${staticCount} static · ${renderedCount} rendered`,
          title: 'Dual-Layer Verification',
          body: 'Pairs millisecond static AST, CSS, and path checks with local Chrome/Chromium getBBox(), getScreenCTM(), and getPointAtLength() probes over Node 24+ built-in WebSocket CDP.',
        },
        profiles: {
          badge: `${profileCount} scenario profiles`,
          title: 'Context-Aware Profiles',
          body: 'Separates icon, illustration, diagram, and GitHub Camo-safe standalone rules so inline web policies never false-positive on static README graphics.',
        },
        'safe-fix': {
          badge: `${autofixCount} deterministic fixes`,
          title: 'Safe Deterministic --fix',
          body: 'Fixes missing viewBox, coordinate precision, <defs> ID collisions, transform-box: fill-box, scoped CSS prefers-reduced-motion, and non-scaling-stroke without inventing semantic copy.',
        },
        'spec-mcp': {
          badge: `${mcpToolCount} MCP tools · 2 skills`,
          title: 'Spec-Compiled Craft & MCP Loop',
          body: 'Compiles rule specs deterministically into specs/dist/catalog.json and the svg-craft skill, paired with the miter tool skill and 5 stdio MCP tools.',
        },
      },
      profilesHeading: 'Scenario Profiles',
      profileColumns: {
        profile: 'Profile',
        useCase: 'Typical Use',
        colorPolicy: 'Color Policy',
        nodeBudget: 'Node Budget',
        renderedChecks: 'Rendered Geometry Checks',
      },
      profiles: {
        icon: {
          useCase: 'Inline UI icons',
          colorPolicy: 'currentColor / var(--*); #hex is error',
          renderedChecks: 'viewbox-clipping',
        },
        illustration: {
          useCase: 'Inline layered scenes',
          colorPolicy: 'var(--*); #hex is error',
          renderedChecks: 'viewbox-clipping, text-bbox-overflow',
        },
        diagram: {
          useCase: 'Architecture & flow charts',
          colorPolicy: 'CSS variables preferred; #hex is warn',
          renderedChecks:
            'All 4 (viewbox-clipping, text-bbox-overflow, element-collision, edge-crosses-text)',
        },
        standalone: {
          useCase: 'GitHub README / Camo / <img> SVGs',
          colorPolicy: 'Explicit #hex allowed; var(--*) & <foreignObject> forbidden',
          renderedChecks: 'viewbox-clipping, text-bbox-overflow',
        },
      },
    },
    install: {
      heading: 'Install Miter.',
      leadBeforePkg: 'Distributed as ',
      pkgCode: '@judexlabs/miter',
      leadAfterPkg:
        ' (CLI + stdio MCP server) with agent plugins for Antigravity, Claude Code, Codex, and a local checkout fallback for pre-release builds.',
      docsNavAria: 'Miter documentation',
      docsLinks: {
        overview: 'Miter Overview',
        rules: `${ruleCount} Canonical Rules`,
        profiles: 'Profiles & Config',
        mcp: 'MCP & Agent Skills',
      },
    },
    installer: {
      tabsAria: 'Miter installation methods',
      copyCommand: 'Copy command',
      copySnippet: 'Copy snippet',
      tabCommandAriaSuffix: 'install command',
      tabSecondaryAriaSuffix: 'secondary command',
      footerNotice: 'MIT-licensed · Node.js >=24.0.0 · zero outbound network during CDP inspection',
      docsLinkLabel: 'miter.judexlabs.com/docs',
      tabs: {
        antigravity: {
          label: 'Antigravity',
          commandLabel: 'Install plugin',
          note: 'Requires Node.js >=24.0.0. Local Chrome/Chromium is optional for static checks and required for miter_inspect and rendered geometry audits.',
        },
        'claude-code': {
          label: 'Claude Code',
          commandLabel: 'Run in Claude Code',
          note: 'Installs both the svg-craft authoring skill and the miter verification skill with the stdio MCP server configuration.',
        },
        codex: {
          label: 'Codex',
          commandLabel: 'Install plugin',
          note: 'Adds the Miter marketplace and enables both skills and the 5-tool stdio MCP server.',
        },
        npx: {
          label: 'npx / Other',
          commandLabel: 'Register MCP server (mcpServers)',
          secondaryLabel: 'Install skills (Cursor, Windsurf, OpenCode, Gemini CLI)',
          note: 'If your skills CLI does not support tree/ subpaths, run: npx -y skills add judexlabs/miter --full-depth --skill svg-craft --skill miter. Pre-npm release? Use the Local tab.',
        },
        local: {
          label: 'Local',
          commandLabel: 'Build workspace clone',
          secondaryLabel: 'Point mcpServers to built CLI entrypoint',
          note: 'Use this pre-release or contributor fallback whenever @judexlabs/miter is not yet published on npm or when testing local edits.',
        },
      },
    },
  },
  'zh-cn': {
    metaTitle: 'Miter — 精确 SVG 与动效几何校验器 | Judex Labs',
    metaDescription:
      '拦截 XML 合法却在真实浏览器中裁剪、重叠或文字溢出的 SVG，以及破损的主题、动效与 GitHub Camo 不变量。双层静态 AST + 本地 Chrome getBBox() 几何检查、4 种预设、6 条安全自动修复与 5 个 stdio MCP 工具。',
    hero: {
      heading: '精确的 SVG 与动效几何校验。',
      lead: 'Miter 捕获传统 SVG linter 漏掉的两类失效模式：XML 合法但在真实浏览器中裁剪、重叠或文字溢出的图表，以及内联网页 SVG 与独立导出图形中的主题、动效和 GitHub Camo 不变量破损。',
      installCta: '安装 Miter',
      docsCta: '阅读 Miter 文档',
      metaLine: `${SITE_CONFIG.cliVersion} · MIT · ${ruleCount} 条规则（${staticCount} 静态 / ${renderedCount} 渲染） · ${profileCount} 种预设 · ${autofixCount} 项自动修复 · ${mcpToolCount} 个 MCP 工具`,
    },
    showcase: {
      heading: '经过 Miter 验收的成品水准。',
      lead: '预览通过静态 AST/CSS 检查与无头 Chrome getBBox() 几何验收的架构图、主题自适应插画与 Camo 安全独立大图。',
      browseCta: '浏览全部 7 件成品',
      playgroundCta: '体验实时工作台',
      badge: '0 错误 · 0 警告',
    },
    protocol: {
      heading: '紧凑的 CLI 裁决，完整的规则指引。',
      leadBeforeCode: '运行 ',
      leadCode: 'miter check --rendered',
      leadAfterCode:
        ' 获取静态与 Chrome CDP 探针的确定性单行诊断，并通过 explain 查看完整的 Summary、Why、Implement & Fix 与 Do NOT 指引。',
      terminalCommand: 'miter check --rendered assets/diagrams/pipeline.svg',
      terminalExit: 'exit 1',
      sampleAria: 'miter check 紧凑输出与 miter explain 片段示例',
      exitCodes: {
        '0': { label: 'PASS', meaning: '未发现阻断性错误。' },
        '1': {
          label: 'FAIL',
          meaning: '存在规则错误或超出 --max-warnings 阈值。',
        },
        '2': {
          label: 'FATAL',
          meaning: '解析失败（MTR-PARSE-001）、参数无效或严格模式下 Chrome 不可用（MTR-ENV-001）。',
        },
      },
    },
    capabilities: {
      heading: '校验真实几何，而非仅检查 XML 语法。',
      pillars: {
        'dual-layer': {
          badge: `${staticCount} 静态 · ${renderedCount} 渲染`,
          title: '双层校验体系',
          body: '将毫秒级静态 AST、CSS 与路径检查，与基于 Node 24+ 内置 WebSocket CDP 的本地 Chrome/Chromium getBBox()、getScreenCTM() 与 getPointAtLength() 探针结合。',
        },
        profiles: {
          badge: `${profileCount} 种场景预设`,
          title: '场景感知预设',
          body: '分离 icon、illustration、diagram 与 GitHub Camo 安全的 standalone 规则，避免内联网页规则误报静态 README SVG。',
        },
        'safe-fix': {
          badge: `${autofixCount} 项确定性修复`,
          title: '安全确定性 --fix',
          body: '确定性修复缺失 viewBox、坐标精度、<defs> ID 冲突、transform-box: fill-box、作用域 CSS prefers-reduced-motion 与 non-scaling-stroke，绝不杜撰语义文案。',
        },
        'spec-mcp': {
          badge: `${mcpToolCount} 个 MCP 工具 · 2 个技能`,
          title: '规范编译工艺与 MCP 闭环',
          body: '从 specs/rules/ 确定性编译出 specs/dist/catalog.json 与 svg-craft 创作技能，并配套 miter 验证技能与 5 个 stdio MCP 工具。',
        },
      },
      profilesHeading: '场景预设',
      profileColumns: {
        profile: '预设',
        useCase: '典型用途',
        colorPolicy: '颜色策略',
        nodeBudget: '节点预算',
        renderedChecks: '渲染几何检查',
      },
      profiles: {
        icon: {
          useCase: '内联 UI 图标',
          colorPolicy: 'currentColor / var(--*)；#hex 报错（error）',
          renderedChecks: 'viewbox-clipping',
        },
        illustration: {
          useCase: '内联分层插画',
          colorPolicy: 'var(--*)；#hex 报错（error）',
          renderedChecks: 'viewbox-clipping, text-bbox-overflow',
        },
        diagram: {
          useCase: '架构图与流程图',
          colorPolicy: '优先 CSS 变量；#hex 警告（warn）',
          renderedChecks:
            '全部 4 项（viewbox-clipping, text-bbox-overflow, element-collision, edge-crosses-text）',
        },
        standalone: {
          useCase: 'GitHub README / Camo / <img> SVG',
          colorPolicy: '允许显式 #hex；禁止 var(--*) 与 <foreignObject>',
          renderedChecks: 'viewbox-clipping, text-bbox-overflow',
        },
      },
    },
    install: {
      heading: '安装 Miter。',
      leadBeforePkg: '以 ',
      pkgCode: '@judexlabs/miter',
      leadAfterPkg:
        '（CLI 与 stdio MCP 服务）分发，提供 Antigravity、Claude Code、Codex 插件，并为预发布阶段提供本地源码回退方案。',
      docsNavAria: 'Miter 文档导航',
      docsLinks: {
        overview: 'Miter 概览',
        rules: `${ruleCount} 条规范规则`,
        profiles: '预设与配置',
        mcp: 'MCP 与 Agent 技能',
      },
    },
    installer: {
      tabsAria: 'Miter 安装方式',
      copyCommand: '复制命令',
      copySnippet: '复制片段',
      tabCommandAriaSuffix: '安装命令',
      tabSecondaryAriaSuffix: '后续命令',
      footerNotice: 'MIT 许可 · Node.js >=24.0.0 · CDP 审查期间禁用全部外网请求',
      docsLinkLabel: 'miter.judexlabs.com/zh-cn/docs',
      tabs: {
        antigravity: {
          label: 'Antigravity',
          commandLabel: '安装插件',
          note: '需要 Node.js >=24.0.0。本地 Chrome/Chromium 对静态检查可选，对 miter_inspect 与渲染几何审计必需。',
        },
        'claude-code': {
          label: 'Claude Code',
          commandLabel: '在 Claude Code 中运行',
          note: '安装 svg-craft 创作技能与 miter 验证技能，并配置 stdio MCP 服务。',
        },
        codex: {
          label: 'Codex',
          commandLabel: '安装插件',
          note: '添加 Miter 插件市场并启用两个技能与 5 工具 stdio MCP 服务。',
        },
        npx: {
          label: 'npx / 其他',
          commandLabel: '注册 MCP 服务（mcpServers）',
          secondaryLabel: '安装技能（Cursor、Windsurf、OpenCode、Gemini CLI）',
          note: '若 skills CLI 不支持 tree/ 子路径，请运行：npx -y skills add judexlabs/miter --full-depth --skill svg-craft --skill miter。若尚未发布到 npm，请使用「本地」标签。',
        },
        local: {
          label: '本地',
          commandLabel: '构建本地克隆仓库',
          secondaryLabel: '将 mcpServers 指向构建后的 CLI 入口',
          note: '在 @judexlabs/miter 尚未发布到 npm 或本地调试修改时使用此回退方案。',
        },
      },
    },
  },
};

export function getMiterDictionary(locale: Locale): MiterDictionary {
  return MITER_DICTIONARY[locale];
}
