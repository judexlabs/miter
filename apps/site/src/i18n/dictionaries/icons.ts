import type { MotionArchetype } from '@judexlabs/miter-motion';
import type { Locale } from '@/i18n/locales';

export interface IconsDictionary {
  readonly metaTitle: string;
  readonly metaDescription: string;
  readonly title: string;
  readonly subtitle: string;
  readonly statsTemplate: string;
  readonly docsLink: string;
  readonly searchPlaceholder: string;
  readonly searchAria: string;
  readonly replayAll: string;
  readonly emptyState: string;
  readonly allArchetypes: string;
  readonly archetypes: Readonly<Record<MotionArchetype, string>>;
  readonly inspectHint: string;
  readonly dialog: {
    readonly previewTab: string;
    readonly svgTab: string;
    readonly recipeTab: string;
    readonly importLabel: string;
    readonly copySvg: string;
    readonly copyImport: string;
    readonly copyRecipe: string;
    readonly openInPlayground: string;
    readonly replay: string;
    readonly hashLabel: string;
    readonly partsLabel: string;
    readonly aliasLabel: string;
    readonly copied: string;
    readonly copyError: string;
  };
  readonly playground: {
    readonly title: string;
    readonly description: string;
    readonly inputLabel: string;
    readonly presetLabel: string;
    readonly triggerLabel: string;
    readonly replay: string;
    readonly copySvg: string;
    readonly sampleLabel: string;
    readonly errorPrefix: string;
    readonly complianceNote: string;
  };
}

export const ICONS_DICTIONARY: Readonly<Record<Locale, IconsDictionary>> = {
  en: {
    metaTitle: 'Animated SVG Icons — Miter',
    metaDescription:
      'Browse 32 curated, Miter-verified pure-SVG Lucide icons from @judexlabs/miter-lucide and test any SVG live with @judexlabs/miter-motion.',
    title: 'Animated SVG Icons',
    subtitle:
      '32 curated pure-SVG icons verified with 0 lint warnings and zero mid-motion clipping in headless Chrome. Hover any card or open one to inspect its declarative MotionRecipe v1.',
    statsTemplate: 'lucide-static {lucideVersion} · {count} verified icons',
    docsLink: 'Read motion docs',
    searchPlaceholder: 'Search icons or aliases (e.g. bell, trash-2)...',
    searchAria: 'Search animated Lucide icons',
    replayAll: 'Replay all',
    emptyState: 'No icons match your filter.',
    allArchetypes: 'All',
    archetypes: {
      swing: 'Swing',
      draw: 'Draw',
      nudge: 'Nudge',
      rotate: 'Rotate',
      pop: 'Pop',
      semantic: 'Semantic',
      ambient: 'Ambient',
    },
    inspectHint: 'Click to inspect recipe & copy',
    dialog: {
      previewTab: 'Overview',
      svgTab: 'Pure SVG',
      recipeTab: 'MotionRecipe',
      importLabel: 'Tree-shakeable import',
      copySvg: 'Copy SVG',
      copyImport: 'Copy import',
      copyRecipe: 'Copy recipe JSON',
      openInPlayground: 'Open in Playground',
      replay: 'Replay',
      hashLabel: 'Geometry hash',
      partsLabel: 'Semantic parts',
      aliasLabel: 'Aliases',
      copied: 'Copied',
      copyError: 'Copy failed',
    },
    playground: {
      title: 'Live SVG Motion Playground',
      description:
        'Paste any inline SVG below to compile a Miter-compliant pure-SVG animation directly in your browser using @judexlabs/miter-motion.',
      inputLabel: 'Source SVG',
      presetLabel: 'Preset',
      triggerLabel: 'Trigger',
      replay: 'Replay',
      copySvg: 'Copy compiled SVG',
      sampleLabel: 'Reset sample',
      errorPrefix: 'Invalid SVG:',
      complianceNote: 'Compiled with transform-box: fill-box and prefers-reduced-motion.',
    },
  },
  'zh-cn': {
    metaTitle: '动效 SVG 图标 — Miter',
    metaDescription:
      '浏览 @judexlabs/miter-lucide 中 32 个经过 Miter 校验与 Chrome 多帧验收的纯 SVG 动效图标，并在浏览器中实时为任意 SVG 注入动效。',
    title: '动效 SVG 图标',
    subtitle:
      '32 个精选纯 SVG 动效图标，均通过 0 警告静态校验与无头 Chrome 多帧防裁切验收。悬停任意卡片即可触发，点击查看声明式 MotionRecipe v1 配方与源码。',
    statsTemplate: 'lucide-static {lucideVersion} · {count} 个已验收图标',
    docsLink: '阅读动效文档',
    searchPlaceholder: '搜索图标名或别名（如 bell、trash-2）...',
    searchAria: '搜索 Lucide 动效图标',
    replayAll: '全部重播',
    emptyState: '没有匹配当前筛选条件的图标。',
    allArchetypes: '全部',
    archetypes: {
      swing: '摆动',
      draw: '描边',
      nudge: '微移',
      rotate: '旋转',
      pop: '轻弹',
      semantic: '语义',
      ambient: '持续',
    },
    inspectHint: '点击查看配方与复制',
    dialog: {
      previewTab: '概览',
      svgTab: '纯 SVG',
      recipeTab: 'MotionRecipe',
      importLabel: '按需树摇导入',
      copySvg: '复制 SVG',
      copyImport: '复制导入代码',
      copyRecipe: '复制配方 JSON',
      openInPlayground: '在 Playground 中打开',
      replay: '重播',
      hashLabel: '几何指纹',
      partsLabel: '语义部件',
      aliasLabel: '别名',
      copied: '已复制',
      copyError: '复制失败',
    },
    playground: {
      title: '任意 SVG 实时试动效',
      description:
        '在下方粘贴任意内联 SVG，直接在浏览器中调用 @judexlabs/miter-motion 编译出完全符合 Miter 规范的纯 SVG 动效。',
      inputLabel: '源 SVG',
      presetLabel: '通用预设',
      triggerLabel: '触发模式',
      replay: '重播',
      copySvg: '复制编译后 SVG',
      sampleLabel: '重置示例',
      errorPrefix: 'SVG 无效：',
      complianceNote: '自动注入 transform-box: fill-box 与 prefers-reduced-motion。',
    },
  },
};

export function getIconsDictionary(locale: Locale): IconsDictionary {
  return ICONS_DICTIONARY[locale];
}
