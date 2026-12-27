import { MITER_SITE_DATA } from '../data/site-data.ts';
import { LOCALES, type Locale } from '../i18n/locales.ts';
import { toDocsPath } from '../i18n/urls.ts';
import { SITE_CONFIG } from './site.ts';

interface SidebarItem {
  readonly slug: string;
  readonly label: Record<Locale, string>;
}

export interface SidebarGroup {
  readonly id: string;
  readonly label: Record<Locale, string>;
  readonly items: readonly SidebarItem[];
}

const coreCount = MITER_SITE_DATA.rules.filter((rule) => rule.category === 'core').length;
const motionCount = MITER_SITE_DATA.rules.filter((rule) => rule.category === 'motion').length;
const diagramCount = MITER_SITE_DATA.rules.filter((rule) => rule.category === 'diagram').length;

export const MITER_DOCS_CONFIG = {
  siteUrl: SITE_CONFIG.siteUrl,
  docsBasePath: '/docs',
  locales: LOCALES,
  defaultLocale: 'en' as Locale,
  staticPaths: ['/'] as const,
} as const;

const SIDEBAR_GROUPS: readonly SidebarGroup[] = [
  {
    id: 'getting-started',
    label: { en: 'Getting Started', 'zh-cn': '快速入门' },
    items: [
      { slug: '', label: { en: 'Overview', 'zh-cn': '概览' } },
      { slug: 'installation', label: { en: 'Installation', 'zh-cn': '安装' } },
      { slug: 'quick-start', label: { en: 'Quick Start', 'zh-cn': '快速开始' } },
    ],
  },
  {
    id: 'concepts',
    label: { en: 'Core Concepts', 'zh-cn': '核心机制' },
    items: [
      {
        slug: 'profiles-and-config',
        label: { en: 'Profiles & Config', 'zh-cn': '场景预设与配置' },
      },
      {
        slug: 'cli-and-formats',
        label: { en: 'CLI & Output Formats', 'zh-cn': 'CLI 与输出格式' },
      },
      {
        slug: 'autofix-and-inspect',
        label: { en: 'Safe Autofix & Inspect', 'zh-cn': '安全修复与几何检查' },
      },
      {
        slug: 'icon-motion',
        label: { en: 'SVG Motion & Icon Packs', 'zh-cn': 'SVG 动效与图标包' },
      },
    ],
  },
  {
    id: 'rules',
    label: { en: 'Rule Reference', 'zh-cn': '规则参考' },
    items: [
      { slug: 'rules', label: { en: 'Overview', 'zh-cn': '概览' } },
      {
        slug: 'rules/core',
        label: {
          en: `Core (${coreCount})`,
          'zh-cn': `基础规则（${coreCount} 条）`,
        },
      },
      {
        slug: 'rules/motion',
        label: {
          en: `Motion (${motionCount})`,
          'zh-cn': `动效规则（${motionCount} 条）`,
        },
      },
      {
        slug: 'rules/diagram',
        label: {
          en: `Diagram & Rendered (${diagramCount})`,
          'zh-cn': `图表与渲染（${diagramCount} 条）`,
        },
      },
    ],
  },
  {
    id: 'integration',
    label: { en: 'Integration & Ops', 'zh-cn': '集成与运维' },
    items: [
      {
        slug: 'mcp-and-skills',
        label: { en: 'MCP & Agent Skills', 'zh-cn': 'MCP 与 Agent 技能' },
      },
      {
        slug: 'ci-and-troubleshooting',
        label: { en: 'CI & Troubleshooting', 'zh-cn': 'CI 与故障排查' },
      },
    ],
  },
] as const;

const FLAT_SIDEBAR_ITEMS = SIDEBAR_GROUPS.flatMap((group) =>
  group.items.map((item) => ({ group, item })),
);

export const ALL_DOC_SLUGS: readonly string[] = FLAT_SIDEBAR_ITEMS.map(({ item }) => item.slug);

export function getSidebarGroups(): readonly SidebarGroup[] {
  return SIDEBAR_GROUPS;
}

export function getBreadcrumbs(
  slug: string,
  locale: Locale,
): Array<{ label: string; href: string | null }> {
  const entry = FLAT_SIDEBAR_ITEMS.find(({ item }) => item.slug === slug);

  if (entry === undefined) {
    return [];
  }

  const docsLabel = locale === 'en' ? 'Docs' : '文档';

  if (slug === '') {
    return [{ label: docsLabel, href: null }];
  }

  const docsRoot = {
    label: docsLabel,
    href: toDocsPath('', locale),
  };

  const firstItem = entry.group.items[0];
  const isRootGroup = firstItem?.slug === '';

  if (isRootGroup) {
    return [docsRoot, { label: entry.item.label[locale], href: null }];
  }

  const isOverviewIndex = firstItem?.label.en === 'Overview';

  if (isOverviewIndex && firstItem.slug === slug) {
    return [docsRoot, { label: entry.group.label[locale], href: null }];
  }

  return [
    docsRoot,
    {
      label: entry.group.label[locale],
      href: toDocsPath(firstItem?.slug ?? '', locale),
    },
    { label: entry.item.label[locale], href: null },
  ];
}

export function getPagination(
  slug: string,
  locale: Locale,
): {
  prev: { label: string; href: string } | null;
  next: { label: string; href: string } | null;
} {
  const index = FLAT_SIDEBAR_ITEMS.findIndex(({ item }) => item.slug === slug);

  if (index === -1) {
    return { prev: null, next: null };
  }

  const prevEntry = index > 0 ? FLAT_SIDEBAR_ITEMS[index - 1] : undefined;
  const nextEntry =
    index < FLAT_SIDEBAR_ITEMS.length - 1 ? FLAT_SIDEBAR_ITEMS[index + 1] : undefined;

  return {
    prev:
      prevEntry === undefined
        ? null
        : { label: prevEntry.item.label[locale], href: toDocsPath(prevEntry.item.slug, locale) },
    next:
      nextEntry === undefined
        ? null
        : { label: nextEntry.item.label[locale], href: toDocsPath(nextEntry.item.slug, locale) },
  };
}
