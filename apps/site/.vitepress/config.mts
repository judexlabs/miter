import fs from 'node:fs';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type DefaultTheme } from 'vitepress';
import { getSidebarGroups } from '../src/config/docs.ts';
import { SITE_CONFIG } from '../src/config/site.ts';
import { toDocsPath } from '../src/i18n/urls.ts';
import { buildTransformHead } from './lib/head.ts';
import { slugifyHeading } from './lib/heading-slug.ts';
import { tokenizeCjkAndLatin } from './lib/search-tokenize.ts';

const siteRoot = path.resolve(import.meta.dirname, '..');
const OG_IMAGE_ALT =
  'Miter — Precision SVG & motion geometry linter, Chrome getBBox() inspector, and stdio MCP server';

// WHY: VitePress isActive() normalizes */index.md to a trailing slash; match directory-index sidebar links so aria-current and usePrevNext stay accurate.
function toSidebarLink(slug: string, locale: 'en' | 'zh-cn'): string {
  const base = toDocsPath(slug, locale);
  const indexCandidate = path.resolve(siteRoot, base.slice(1), 'index.md');
  return indexCandidate.startsWith(`${siteRoot}${path.sep}`) && fs.existsSync(indexCandidate)
    ? `${base}/`
    : base;
}

function buildSidebar(locale: 'en' | 'zh-cn'): DefaultTheme.SidebarItem[] {
  return getSidebarGroups().map((group) => ({
    text: group.label[locale],
    collapsed: false,
    items: group.items.map((item) => ({
      text: item.label[locale],
      link: toSidebarLink(item.slug, locale),
    })),
  }));
}

export default defineConfig({
  srcDir: '.',
  outDir: 'dist',
  cacheDir: '.vitepress/cache',
  cleanUrls: true,
  lastUpdated: false,
  markdown: {
    anchor: { slugify: slugifyHeading },
    headers: { slugify: slugifyHeading },
    toc: { slugify: slugifyHeading },
  },
  // WHY: VitePress client pathToFile resolves slashless dir links via *_index.md; build dead-link checker skips /index.
  ignoreDeadLinks: [
    (url) => {
      if (!url.startsWith('/') || url.endsWith('/')) {
        return false;
      }
      const candidate = path.resolve(siteRoot, url.slice(1), 'index.md');
      return candidate.startsWith(`${siteRoot}${path.sep}`) && fs.existsSync(candidate);
    },
  ],
  srcExclude: [
    'dist/**',
    'node_modules/**',
    'src/**',
    'test/**',
    'public/**',
    'scripts/**',
    'README.md',
    'AGENTS.md',
  ],
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    ['link', { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }],
  ],
  transformHead(context) {
    return buildTransformHead(
      {
        relativePath: context.pageData.relativePath,
        title: context.title || context.pageData.title,
        description: context.description || context.pageData.description,
      },
      SITE_CONFIG.siteUrl,
      OG_IMAGE_ALT,
    );
  },
  async buildEnd(siteConfig) {
    const { emitStaticEndpoints } = await import('./lib/llms.ts');
    await emitStaticEndpoints(siteConfig.outDir, siteConfig.root);
  },
  locales: {
    root: {
      label: 'English',
      lang: 'en',
      title: 'Miter',
      description:
        'Precision SVG & motion geometry linter, Chrome getBBox() inspector, safe autofixer, and 7-tool stdio MCP server by Judex Labs.',
      themeConfig: {
        nav: [
          { text: 'Docs', link: '/docs' },
          { text: 'Icons', link: '/icons' },
          { text: 'Examples', link: '/examples' },
          { text: 'Playground', link: '/playground' },
          { text: 'Judex Labs', link: SITE_CONFIG.orgHomeUrl },
          { text: 'GitHub', link: SITE_CONFIG.repoUrl },
        ],
        sidebar: {
          '/docs': buildSidebar('en'),
        },
        outline: { level: [2, 3], label: 'On this page' },
        socialLinks: [{ icon: 'github', link: SITE_CONFIG.repoUrl }],
      },
    },
    'zh-cn': {
      label: '简体中文',
      lang: 'zh-CN',
      link: '/zh-cn',
      title: 'Miter',
      description:
        '精确的 SVG 与动效几何校验器、本地 Chrome getBBox() 检查器、安全自动修复与 7 工具 stdio MCP 服务。',
      themeConfig: {
        nav: [
          { text: '文档', link: '/zh-cn/docs' },
          { text: '图标', link: '/zh-cn/icons' },
          { text: '示例', link: '/zh-cn/examples' },
          { text: '工作台', link: '/zh-cn/playground' },
          { text: 'Judex Labs', link: `${SITE_CONFIG.orgHomeUrl}/zh-cn` },
          { text: 'GitHub', link: SITE_CONFIG.repoUrl },
        ],
        sidebar: {
          '/zh-cn/docs': buildSidebar('zh-cn'),
        },
        outline: { level: [2, 3], label: '本页目录' },
        docFooter: { prev: '上一页', next: '下一页' },
        returnToTopLabel: '返回顶部',
        sidebarMenuLabel: '菜单',
        darkModeSwitchLabel: '外观',
        langMenuLabel: '切换语言',
        socialLinks: [{ icon: 'github', link: SITE_CONFIG.repoUrl }],
      },
    },
  },
  themeConfig: {
    search: {
      provider: 'local',
      options: {
        miniSearch: {
          options: {
            tokenize: tokenizeCjkAndLatin,
          },
          searchOptions: {
            fuzzy: 0.2,
            prefix: true,
            boost: { title: 4, text: 2, titles: 1 },
          },
        },
        locales: {
          'zh-cn': {
            translations: {
              button: { buttonText: '搜索文档', buttonAriaLabel: '搜索文档' },
              modal: {
                displayDetails: '显示详细列表',
                resetButtonTitle: '清除查询条件',
                backButtonTitle: '关闭搜索',
                noResultsText: '未找到相关结果',
                footer: {
                  selectText: '选择',
                  navigateText: '切换',
                  closeText: '关闭',
                },
              },
            },
          },
        },
      },
    },
  },
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(siteRoot, 'src'),
      },
    },
  },
});
