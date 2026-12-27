import type { FaultKind } from '@/lib/playground-sandbox';
import type { Locale } from '@/i18n/locales';

export interface PlaygroundDictionary {
  readonly metaTitle: string;
  readonly metaDescription: string;
  readonly title: string;
  readonly subtitle: string;
  readonly toolbar: {
    readonly loadExample: string;
    readonly verifiedGroup: string;
    readonly flawedGroup: string;
    readonly uploadSvg: string;
    readonly uploadTooLarge: string;
    readonly uploadError: string;
    readonly profileLabel: string;
    readonly profileAuto: string;
    readonly autoFix: string;
    readonly undo: string;
    readonly reset: string;
    readonly copySvg: string;
    readonly downloadSvg: string;
    readonly copied: string;
    readonly copyError: string;
  };
  readonly editor: {
    readonly sourceTab: string;
    readonly motionTab: string;
    readonly sourceLabel: string;
    readonly breakHeading: string;
    readonly faults: Readonly<Record<FaultKind, string>>;
    readonly presetLabel: string;
    readonly triggerLabel: string;
    readonly applyMotion: string;
    readonly motionApplied: string;
    readonly motionErrorPrefix: string;
  };
  readonly stage: {
    readonly iframeTitle: string;
    readonly light: string;
    readonly dark: string;
    readonly overlay: string;
    readonly reducedMotion: string;
    readonly replay: string;
    readonly zoomFit: string;
    readonly mountWeb: string;
    readonly mountStandalone: string;
    readonly legendElements: string;
    readonly legendText: string;
    readonly legendIssue: string;
    readonly legendCrossing: string;
    readonly sandboxNote: string;
  };
  readonly diagnostics: {
    readonly pass: string;
    readonly fail: string;
    readonly fatal: string;
    readonly errors: string;
    readonly warnings: string;
    readonly profilePrefix: string;
    readonly rulesCheckedTemplate: string;
    readonly probeMetaTemplate: string;
    readonly emptyTitle: string;
    readonly emptyBody: string;
    readonly autofixable: string;
    readonly whyLabel: string;
    readonly fixLabel: string;
    readonly docLink: string;
  };
}

export const PLAYGROUND_DICTIONARY: Readonly<Record<Locale, PlaygroundDictionary>> = {
  en: {
    metaTitle: 'SVG Playground — Miter',
    metaDescription:
      'Inspect, break, and auto-fix SVGs directly in your browser using all 20 real Miter rules (16 static/motion + 4 live DOM getBBox() checks) inside a script-free sandboxed iframe.',
    title: 'Live SVG Playground',
    subtitle:
      'Run the real @judexlabs/miter-core engine and live DOM getBBox() probe directly in your browser. Zero backend, script-free iframe isolation.',
    toolbar: {
      loadExample: 'Examples',
      verifiedGroup: 'Verified showcase (0 errors)',
      flawedGroup: 'Flawed samples to fix',
      uploadSvg: 'Upload .svg',
      uploadTooLarge: 'File exceeds the 256 KB Playground limit.',
      uploadError: 'Unable to read SVG file.',
      profileLabel: 'Profile',
      profileAuto: 'Auto',
      autoFix: 'Auto-fix',
      undo: 'Undo',
      reset: 'Reset',
      copySvg: 'Copy SVG',
      downloadSvg: 'Download',
      copied: 'Copied',
      copyError: 'Copy failed',
    },
    editor: {
      sourceTab: 'Source',
      motionTab: 'Motion',
      sourceLabel: 'SVG source code',
      breakHeading: 'Try breaking a rule:',
      faults: {
        'remove-viewbox': 'Remove viewBox',
        'hardcode-hex': 'Hardcode #hex',
        'overflow-text': 'Overflow text',
        'strip-reduced-motion': 'Strip reduced-motion',
      },
      presetLabel: 'Motion preset',
      triggerLabel: 'Trigger',
      applyMotion: 'Apply motion to source',
      motionApplied: 'Motion CSS compiled and verified.',
      motionErrorPrefix: 'Motion compile failed:',
    },
    stage: {
      iframeTitle: 'Sandboxed SVG geometry preview',
      light: 'Light',
      dark: 'Dark',
      overlay: 'getBBox() overlay',
      reducedMotion: 'Reduced motion',
      replay: 'Replay',
      zoomFit: 'Fit',
      mountWeb: 'web · OKLCH tokens',
      mountStandalone: 'standalone · Camo isolated',
      legendElements: 'Element bbox',
      legendText: 'Text bbox',
      legendIssue: 'Issue / overflow',
      legendCrossing: 'Edge crossing',
      sandboxNote: 'Rendered inside <iframe sandbox="allow-same-origin"> (no allow-scripts).',
    },
    diagnostics: {
      pass: 'PASS',
      fail: 'FAIL',
      fatal: 'FATAL',
      errors: 'errors',
      warnings: 'warnings',
      profilePrefix: 'profile',
      rulesCheckedTemplate: '{staticCount} static + {renderedCount} live getBBox() rules',
      probeMetaTemplate: '{elements} elements · viewBox {viewBox}',
      emptyTitle: 'Clean SVG — 0 errors, 0 warnings',
      emptyBody:
        'Try one of the fault chips below the editor, load a flawed sample, or paste your own SVG to test Miter live.',
      autofixable: 'Autofixable',
      whyLabel: 'Why',
      fixLabel: 'Fix',
      docLink: 'Rule docs',
    },
  },
  'zh-cn': {
    metaTitle: 'SVG 实时工作台 — Miter',
    metaDescription:
      '直接在浏览器中运行全部 20 条真实 Miter 规则（16 静态/动效 + 4 实时 DOM getBBox() 探测）、确定性自动修复与动效编译，零后端且无脚本沙盒隔离。',
    title: 'SVG 实时工作台',
    subtitle:
      '直接在浏览器中运行真实的 @judexlabs/miter-core 校验与修复引擎以及实时 DOM getBBox() 探测。零后端、无脚本沙盒隔离。',
    toolbar: {
      loadExample: '加载示例',
      verifiedGroup: '已验收成品（0 错误）',
      flawedGroup: '待修复缺陷样例',
      uploadSvg: '上传 .svg',
      uploadTooLarge: '文件超过 Playground 的 256 KB 上限。',
      uploadError: '读取 SVG 文件失败。',
      profileLabel: '预设',
      profileAuto: '自动',
      autoFix: '自动修复',
      undo: '撤销',
      reset: '重置',
      copySvg: '复制 SVG',
      downloadSvg: '下载',
      copied: '已复制',
      copyError: '复制失败',
    },
    editor: {
      sourceTab: '源码',
      motionTab: '动效',
      sourceLabel: 'SVG 源码编辑器',
      breakHeading: '试试故意改坏它：',
      faults: {
        'remove-viewbox': '移除 viewBox',
        'hardcode-hex': '写死 #hex',
        'overflow-text': '撑爆文字标签',
        'strip-reduced-motion': '去掉减弱动效',
      },
      presetLabel: '动效预设',
      triggerLabel: '触发模式',
      applyMotion: '编译动效并写入源码',
      motionApplied: '已编译动效 CSS 并重新校验。',
      motionErrorPrefix: '动效编译失败：',
    },
    stage: {
      iframeTitle: '沙盒隔离 SVG 几何预览',
      light: '浅色',
      dark: '深色',
      overlay: 'getBBox() 叠加框',
      reducedMotion: '减弱动效',
      replay: '重播',
      zoomFit: '适应',
      mountWeb: 'web · 注入 OKLCH 变量',
      mountStandalone: 'standalone · Camo 隔离',
      legendElements: '元素边界框',
      legendText: '文本边界框',
      legendIssue: '告警 / 越界',
      legendCrossing: '连线穿字',
      sandboxNote: '渲染于 <iframe sandbox="allow-same-origin">（禁用脚本执行）。',
    },
    diagnostics: {
      pass: '通过',
      fail: '未通过',
      fatal: '致命错误',
      errors: '错误',
      warnings: '警告',
      profilePrefix: '预设',
      rulesCheckedTemplate: '{staticCount} 静态 + {renderedCount} 实时 getBBox() 规则',
      probeMetaTemplate: '{elements} 个元素 · viewBox {viewBox}',
      emptyTitle: '校验通过 — 0 错误，0 警告',
      emptyBody: '点击编辑器下方的快捷故障按钮、加载缺陷样例，或粘贴你的 SVG 实时体验 Miter。',
      autofixable: '可自动修复',
      whyLabel: '原因',
      fixLabel: '修复建议',
      docLink: '规则文档',
    },
  },
};

export function getPlaygroundDictionary(locale: Locale): PlaygroundDictionary {
  return PLAYGROUND_DICTIONARY[locale];
}
