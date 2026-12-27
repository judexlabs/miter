import { describe, expect, it } from 'vite-plus/test';
import { getAlternateUrls, getCanonicalUrl, toDocsPath, toSitePath } from '../i18n/urls.ts';
import { ALL_DOC_SLUGS, getBreadcrumbs, getPagination, getSidebarGroups } from './docs.ts';
import {
  ALL_CANONICAL_ROUTES,
  ALL_PRERENDER_ROUTES,
  EN_CANONICAL_ROUTES,
  STATIC_PAGE_PATHS,
  ZH_CANONICAL_ROUTES,
  isValidDocSlug,
} from './routes.ts';
import { SITE_CONFIG } from './site.ts';

describe('docs sidebar and slugs', () => {
  it('defines 4 sidebar groups with 13 exact product-local slugs', () => {
    expect(getSidebarGroups()).toHaveLength(4);
    expect(ALL_DOC_SLUGS).toEqual([
      '',
      'installation',
      'quick-start',
      'profiles-and-config',
      'cli-and-formats',
      'autofix-and-inspect',
      'icon-motion',
      'rules',
      'rules/core',
      'rules/motion',
      'rules/diagram',
      'mcp-and-skills',
      'ci-and-troubleshooting',
    ]);
    expect(new Set(ALL_DOC_SLUGS).size).toBe(13);

    for (const slug of ALL_DOC_SLUGS) {
      expect(slug.startsWith('/')).toBe(false);
      expect(slug.startsWith('miter/')).toBe(false);
      expect(slug).not.toBe('miter');
      expect(isValidDocSlug(slug)).toBe(true);
    }

    expect(isValidDocSlug('miter/rules')).toBe(false);
    expect(isValidDocSlug('missing')).toBe(false);
  });

  it('computes dynamic rule counts in Rule Reference labels', () => {
    const rulesGroup = getSidebarGroups().find((group) => group.id === 'rules');
    expect(rulesGroup?.items.map((item) => item.label.en)).toEqual([
      'Overview',
      'Core (10)',
      'Motion (5)',
      'Diagram & Rendered (5)',
    ]);
    expect(rulesGroup?.items.map((item) => item.label['zh-cn'])).toEqual([
      '概览',
      '基础规则（10 条）',
      '动效规则（5 条）',
      '图表与渲染（5 条）',
    ]);
  });
});

describe('routes and URL helpers', () => {
  it('produces 17 EN, 17 ZH, 34 canonical, and 35 prerender routes ending in /404', () => {
    expect(STATIC_PAGE_PATHS).toEqual(['/', '/examples', '/playground', '/icons']);
    expect(EN_CANONICAL_ROUTES).toHaveLength(17);
    expect(ZH_CANONICAL_ROUTES).toHaveLength(17);
    expect(ALL_CANONICAL_ROUTES).toHaveLength(34);
    expect(ALL_PRERENDER_ROUTES).toHaveLength(35);
    expect(ALL_PRERENDER_ROUTES.at(-1)).toBe('/404');
  });

  it('anchors canonical and alternate URLs on https://miter.judexlabs.com', () => {
    expect(SITE_CONFIG.siteUrl).toBe('https://miter.judexlabs.com');
    expect(toDocsPath('', 'en')).toBe('/docs');
    expect(toDocsPath('rules/diagram', 'zh-cn')).toBe('/zh-cn/docs/rules/diagram');
    expect(toSitePath('/docs/mcp-and-skills', 'zh-cn')).toBe('/zh-cn/docs/mcp-and-skills');
    expect(getCanonicalUrl('/docs/rules/')).toBe('https://miter.judexlabs.com/docs/rules');
    expect(getAlternateUrls('/docs/cli-and-formats')).toEqual({
      en: 'https://miter.judexlabs.com/docs/cli-and-formats',
      zhHans: 'https://miter.judexlabs.com/zh-cn/docs/cli-and-formats',
      xDefault: 'https://miter.judexlabs.com/docs/cli-and-formats',
    });
  });
});

describe('getBreadcrumbs and getPagination', () => {
  it('handles root overview, getting started items, Overview section index, and non-Overview first items', () => {
    expect(getBreadcrumbs('', 'en')).toEqual([{ label: 'Docs', href: null }]);
    expect(getBreadcrumbs('installation', 'en')).toEqual([
      { label: 'Docs', href: '/docs' },
      { label: 'Installation', href: null },
    ]);
    expect(getBreadcrumbs('profiles-and-config', 'en')).toEqual([
      { label: 'Docs', href: '/docs' },
      { label: 'Core Concepts', href: '/docs/profiles-and-config' },
      { label: 'Profiles & Config', href: null },
    ]);
    expect(getBreadcrumbs('rules', 'en')).toEqual([
      { label: 'Docs', href: '/docs' },
      { label: 'Rule Reference', href: null },
    ]);
    expect(getBreadcrumbs('rules/core', 'en')).toEqual([
      { label: 'Docs', href: '/docs' },
      { label: 'Rule Reference', href: '/docs/rules' },
      { label: 'Core (10)', href: null },
    ]);
    expect(getBreadcrumbs('mcp-and-skills', 'en')).toEqual([
      { label: 'Docs', href: '/docs' },
      { label: 'Integration & Ops', href: '/docs/mcp-and-skills' },
      { label: 'MCP & Agent Skills', href: null },
    ]);
    expect(getBreadcrumbs('unknown', 'en')).toEqual([]);
  });

  it('localizes breadcrumbs for zh-cn', () => {
    expect(getBreadcrumbs('rules', 'zh-cn')).toEqual([
      { label: '文档', href: '/zh-cn/docs' },
      { label: '规则参考', href: null },
    ]);
    expect(getBreadcrumbs('rules/diagram', 'zh-cn')).toEqual([
      { label: '文档', href: '/zh-cn/docs' },
      { label: '规则参考', href: '/zh-cn/docs/rules' },
      { label: '图表与渲染（5 条）', href: null },
    ]);
  });

  it('returns sequential pagination across groups for EN and ZH-CN', () => {
    expect(getPagination('', 'en')).toEqual({
      prev: null,
      next: { label: 'Installation', href: '/docs/installation' },
    });
    expect(getPagination('rules/diagram', 'zh-cn')).toEqual({
      prev: { label: '动效规则（5 条）', href: '/zh-cn/docs/rules/motion' },
      next: { label: 'MCP 与 Agent 技能', href: '/zh-cn/docs/mcp-and-skills' },
    });
    expect(getPagination('ci-and-troubleshooting', 'en')).toEqual({
      prev: { label: 'MCP & Agent Skills', href: '/docs/mcp-and-skills' },
      next: null,
    });
  });
});
