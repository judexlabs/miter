import type { MiterProfile } from '@judexlabs/miter-core/types';
import type { Locale } from '@/i18n/locales';

export interface ExamplesDictionary {
  readonly metaTitle: string;
  readonly metaDescription: string;
  readonly title: string;
  readonly subtitle: string;
  readonly statsTemplate: string;
  readonly openPlaygroundCta: string;
  readonly allProfiles: string;
  readonly profiles: Readonly<Record<MiterProfile, string>>;
  readonly controls: {
    readonly light: string;
    readonly dark: string;
    readonly replay: string;
    readonly reducedMotion: string;
    readonly themeToggleAria: string;
  };
  readonly badges: {
    readonly verifiedTemplate: string;
    readonly chromeVerified: string;
    readonly camoPair: string;
    readonly animated: string;
  };
  readonly meta: {
    readonly viewBox: string;
    readonly primitives: string;
    readonly size: string;
    readonly craftNote: string;
    readonly rulesLabel: string;
  };
  readonly actions: {
    readonly openInPlayground: string;
    readonly viewSource: string;
    readonly exploreIcons: string;
    readonly copySvg: string;
    readonly downloadSvg: string;
    readonly copied: string;
    readonly copyError: string;
    readonly lightSourceTab: string;
    readonly darkSourceTab: string;
  };
  readonly emptyState: string;
  readonly sourceDialog: {
    readonly subtitle: string;
  };
  readonly iconSuite: {
    readonly toolbarLabel: string;
    readonly magnifiedLabel: string;
  };
}

export const EXAMPLES_DICTIONARY: Readonly<Record<Locale, ExamplesDictionary>> = {
  en: {
    metaTitle: 'Examples Showcase — Miter',
    metaDescription:
      'Explore 7 curated, Chrome-verified finished SVGs across diagram, illustration, standalone, and icon profiles — built and gated with zero Miter errors or warnings.',
    title: 'Curated SVG Showcase',
    subtitle:
      'Seven finished works across all four Miter scenario profiles. Every piece is gated by static AST/CSS checks and real headless Chrome getBBox() geometry verification with zero errors and zero warnings.',
    statsTemplate: '{count} verified works · 4 profiles · 0 errors / 0 warnings',
    openPlaygroundCta: 'Open Playground',
    allProfiles: 'All',
    profiles: {
      diagram: 'Diagram',
      illustration: 'Illustration',
      standalone: 'Standalone',
      icon: 'Icon',
    },
    controls: {
      light: 'Light',
      dark: 'Dark',
      replay: 'Replay',
      reducedMotion: 'Reduced motion',
      themeToggleAria: 'Preview stage theme',
    },
    badges: {
      verifiedTemplate: '{errors} errors · {warnings} warnings',
      chromeVerified: 'Chrome getBBox() verified',
      camoPair: '<picture> dual-theme',
      animated: 'Animated',
    },
    meta: {
      viewBox: 'viewBox',
      primitives: 'primitives',
      size: 'size',
      craftNote: 'Craft notes',
      rulesLabel: 'Rules demonstrated',
    },
    actions: {
      openInPlayground: 'Open in Playground',
      viewSource: 'View Source',
      exploreIcons: 'Explore all 32 icons',
      copySvg: 'Copy SVG',
      downloadSvg: 'Download .svg',
      copied: 'Copied',
      copyError: 'Copy failed',
      lightSourceTab: 'Light variant',
      darkSourceTab: 'Dark variant',
    },
    emptyState: 'No examples match the selected profile.',
    sourceDialog: {
      subtitle: 'Zero-drift source verified by scripts/build-examples.ts.',
    },
    iconSuite: {
      toolbarLabel: 'UI toolbar context (20px)',
      magnifiedLabel: 'Pivot choreography preview (36px)',
    },
  },
  'zh-cn': {
    metaTitle: '成品展厅 — Miter',
    metaDescription:
      '浏览 7 件覆盖 diagram、illustration、standalone 与 icon 四大预设的高水准 SVG 成品，全部通过 Miter 静态规则与无头 Chrome getBBox() 零警告验收。',
    title: '精选成品展厅',
    subtitle:
      '7 件覆盖 Miter 全部 4 大场景预设的标杆成品。每件作品均经过真实静态 AST/CSS 校验与无头 Chrome getBBox() 几何验收，严格保持 0 错误、0 警告。',
    statsTemplate: '{count} 件已验收成品 · 4 大预设 · 0 错误 / 0 警告',
    openPlaygroundCta: '打开 Playground',
    allProfiles: '全部',
    profiles: {
      diagram: '架构图',
      illustration: '插画',
      standalone: '独立大图',
      icon: '图标',
    },
    controls: {
      light: '浅色',
      dark: '深色',
      replay: '重播',
      reducedMotion: '减弱动效',
      themeToggleAria: '预览画布主题',
    },
    badges: {
      verifiedTemplate: '{errors} 错误 · {warnings} 警告',
      chromeVerified: 'Chrome getBBox() 已验收',
      camoPair: '<picture> 双主题',
      animated: '含动效',
    },
    meta: {
      viewBox: 'viewBox',
      primitives: '图元',
      size: '体积',
      craftNote: '工艺说明',
      rulesLabel: '关键规则',
    },
    actions: {
      openInPlayground: '在 Playground 中打开',
      viewSource: '查看源码',
      exploreIcons: '浏览全部 32 个图标',
      copySvg: '复制 SVG',
      downloadSvg: '下载 .svg',
      copied: '已复制',
      copyError: '复制失败',
      lightSourceTab: '浅色版本',
      darkSourceTab: '深色版本',
    },
    emptyState: '当前预设下没有匹配的作品。',
    sourceDialog: {
      subtitle: '由 scripts/build-examples.ts 零漂移校验生成的源码。',
    },
    iconSuite: {
      toolbarLabel: '工具栏真实尺寸（20px）',
      magnifiedLabel: '物理枢轴放大预览（36px）',
    },
  },
};

export function getExamplesDictionary(locale: Locale): ExamplesDictionary {
  return EXAMPLES_DICTIONARY[locale];
}
