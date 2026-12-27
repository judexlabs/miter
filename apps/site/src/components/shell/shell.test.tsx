import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';
import { DocsLayout } from '@/components/docs/docs-layout';
import { MiterPage } from '@/components/pages/miter-page';
import { SITE_CONFIG } from '@/config/site';
import { ECOSYSTEM_CATALOG_URL, STATIC_ECOSYSTEM_CATALOG } from '@/lib/ecosystem/catalog';
import { buildPageHead } from '@/lib/head';
import { THEME_STORAGE_KEY } from '@/lib/theme-state';
import { CopyButton } from './copy-button';
import { JudexMark } from './judex-mark';
import { LocaleSwitcher } from './locale-switcher';
import { NotFoundView } from './not-found-view';
import { SiteFooter } from './site-footer';
import { SiteHeader } from './site-header';
import { ThemeProvider } from './theme-provider';
import { ThemeSwitcher } from './theme-switcher';

function createMemoryStorage(initialEntries: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initialEntries));

  return {
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
  };
}

beforeEach(() => {
  document.documentElement.classList.remove('dark');
  document.documentElement.style.colorScheme = '';
  window.sessionStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe('buildPageHead', () => {
  it('emits slashless canonical URLs anchored on miter.judexlabs.com and escaped JSON-LD', () => {
    const head = buildPageHead({
      title: 'Miter',
      description: 'Precision SVG & motion geometry linter.',
      enPath: '/',
      locale: 'en',
      jsonLd: [{ '@type': 'SoftwareApplication', name: '<Miter>' }],
    });

    const canonical = head.links.find((link) => link.rel === 'canonical');
    const alternates = head.links.filter((link) => link.rel === 'alternate');

    expect(canonical?.href).toBe('https://miter.judexlabs.com/');
    expect(alternates).toEqual([
      { rel: 'alternate', hrefLang: 'en', href: 'https://miter.judexlabs.com/' },
      { rel: 'alternate', hrefLang: 'zh-Hans', href: 'https://miter.judexlabs.com/zh-cn' },
      { rel: 'alternate', hrefLang: 'x-default', href: 'https://miter.judexlabs.com/' },
    ]);

    expect(head.scripts).toHaveLength(2);
    expect(head.scripts[1]?.children).toContain('\\u003cMiter>');
    expect(head.scripts[1]?.children).not.toContain('<Miter>');
  });

  it('adds robots noindex and omits canonical and hreflang alternates on 404', () => {
    const head = buildPageHead({
      title: '404 — Page Not Found | Miter',
      description: 'Page not found.',
      enPath: '/404',
      locale: 'en',
      noindex: true,
    });

    const robots = head.meta.find((entry) => 'name' in entry && entry.name === 'robots');
    expect(robots && 'content' in robots ? robots.content : undefined).toBe('noindex');
    expect(head.links).toEqual([]);
  });
});

describe('JudexMark', () => {
  it('renders the 06B meridian split SVG geometry with dual-theme fills', () => {
    const { container } = render(<JudexMark size={20} label="Judex Labs" />);
    const svg = container.querySelector('svg');
    const paths = container.querySelectorAll('path');

    expect(svg?.getAttribute('viewBox')).toBe('0 0 100 100');
    expect(svg?.getAttribute('role')).toBe('img');
    expect(paths).toHaveLength(2);
  });
});

describe('CopyButton', () => {
  it('copies text and announces copied status outside the button', async () => {
    const copied: string[] = [];
    render(
      <CopyButton
        text="npx -y @judexlabs/miter mcp"
        label="Copy command"
        copiedLabel="Copied"
        writeText={async (value) => {
          copied.push(value);
        }}
      />,
    );

    const button = screen.getByRole('button', { name: 'Copy command' });
    const status = screen.getByRole('status');

    expect(button.contains(status)).toBe(false);
    fireEvent.click(button);

    await waitFor(() => {
      expect(copied).toEqual(['npx -y @judexlabs/miter mcp']);
      expect(status.textContent?.trim()).toBe('Copied');
    });
  });

  it('announces error state when clipboard rejects', async () => {
    render(
      <CopyButton
        text="https://miter.judexlabs.com"
        label="Copy URL"
        errorLabel="Copy failed"
        writeText={async () => {
          throw new Error('denied');
        }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Copy URL' }));

    await waitFor(() => {
      expect(screen.getByRole('status').textContent?.trim()).toBe('Copy failed');
    });
  });
});

describe('LocaleSwitcher & ThemeSwitcher', () => {
  it('switches locale href cleanly with matching hreflang', () => {
    const { rerender } = render(<LocaleSwitcher locale="en" pathname="/docs/rules" />);
    const toZh = screen.getByRole('link', { name: /Switch language/i });
    expect(toZh.getAttribute('href')).toBe('/zh-cn/docs/rules');
    expect(toZh.getAttribute('hreflang')).toBe('zh-Hans');

    rerender(<LocaleSwitcher locale="zh-cn" pathname="/zh-cn/docs/rules" />);
    const toEn = screen.getByRole('link', { name: /切换语言/i });
    expect(toEn.getAttribute('href')).toBe('/docs/rules');
    expect(toEn.getAttribute('hreflang')).toBe('en');
  });

  it('toggles .dark on documentElement and persists theme choice in judex-theme', async () => {
    const storage = createMemoryStorage();

    render(
      <ThemeProvider storageKey={THEME_STORAGE_KEY} storage={storage}>
        <ThemeSwitcher locale="en" />
      </ThemeProvider>,
    );

    const trigger = screen.getByRole('button', { name: 'Theme' });

    fireEvent.click(trigger);
    fireEvent.click(await screen.findByRole('menuitemradio', { name: 'Dark' }));

    await waitFor(() => {
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(storage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    });

    fireEvent.click(trigger);
    fireEvent.click(await screen.findByRole('menuitemradio', { name: 'System' }));

    await waitFor(() => {
      expect(storage.getItem(THEME_STORAGE_KEY)).toBeNull();
    });
  });
});

describe('SiteHeader', () => {
  it('uses miter active product override, never calls api/versions, and opens localized mobile navigation drawer', async () => {
    const originalFetch = globalThis.fetch;
    const requestedUrls: string[] = [];

    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      requestedUrls.push(url);
      return new Response(JSON.stringify(STATIC_ECOSYSTEM_CATALOG), { status: 200 });
    }) as typeof globalThis.fetch;

    try {
      let searchOpens = 0;

      const { container, rerender } = render(
        <ThemeProvider storageKey={THEME_STORAGE_KEY} storage={createMemoryStorage()}>
          <SiteHeader
            locale="en"
            pathname="/"
            onOpenSearch={() => {
              searchOpens += 1;
            }}
          />
        </ThemeProvider>,
      );

      await waitFor(() => {
        expect(requestedUrls).toEqual([ECOSYSTEM_CATALOG_URL]);
      });
      expect(requestedUrls.some((url) => url.includes('api/versions'))).toBe(false);

      expect(container.querySelector('header')?.hasAttribute('data-pagefind-ignore')).toBe(true);
      expect(container.querySelectorAll('select')).toHaveLength(0);
      expect(screen.getByRole('link', { name: 'Examples' }).getAttribute('href')).toBe('/examples');
      expect(screen.getByRole('link', { name: 'Playground' }).getAttribute('href')).toBe(
        '/playground',
      );
      expect(screen.getByRole('link', { name: 'Docs' }).getAttribute('href')).toBe('/docs');
      expect(screen.getByRole('link', { name: 'Install' }).getAttribute('href')).toBe('#install');

      fireEvent.click(screen.getByRole('button', { name: 'Search documentation and site' }));
      expect(searchOpens).toBe(1);

      const mobileTrigger = screen.getByRole('button', { name: 'Open navigation: Miter Docs' });
      fireEvent.click(mobileTrigger);
      const mobileDialog = await screen.findByRole('dialog');
      const mobileNav = within(mobileDialog);
      expect(mobileNav.getByRole('link', { name: /Miter/i }).getAttribute('href')).toBe('/');
      expect(mobileNav.getByRole('link', { name: /Miter/i }).getAttribute('aria-current')).toBe(
        'page',
      );
      expect(mobileNav.getByRole('link', { name: 'Examples' }).getAttribute('href')).toBe(
        '/examples',
      );
      expect(mobileNav.getByRole('link', { name: 'Playground' }).getAttribute('href')).toBe(
        '/playground',
      );
      expect(mobileNav.getByRole('link', { name: 'Docs' }).getAttribute('href')).toBe('/docs');

      fireEvent.keyDown(mobileDialog, { key: 'Escape' });

      rerender(
        <ThemeProvider storageKey={THEME_STORAGE_KEY} storage={createMemoryStorage()}>
          <SiteHeader locale="zh-cn" pathname="/zh-cn/docs/rules" />
        </ThemeProvider>,
      );

      expect(screen.getByRole('button', { name: '打开导航: Miter 文档' })).toBeTruthy();
      expect(screen.getByRole('link', { name: '文档' }).getAttribute('aria-current')).toBe('page');
      expect(screen.queryByRole('link', { name: '安装' })).toBeNull();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe('SiteFooter', () => {
  it('renders orgHomeUrl, remandUrl, inquestUrl, docketUrl, docs, llms.txt, repoUrl, privacy, inquest privacy, and support mailto', () => {
    const { container } = render(<SiteFooter locale="zh-cn" />);
    const footer = container.querySelector('footer');

    expect(footer?.hasAttribute('data-pagefind-ignore')).toBe(true);
    expect(screen.getByRole('link', { name: /Judex Labs/ }).getAttribute('href')).toBe(
      'https://judexlabs.com/zh-cn',
    );
    expect(screen.getByRole('link', { name: /Remand/ }).getAttribute('href')).toBe(
      'https://remand.judexlabs.com/zh-cn',
    );
    expect(screen.getByRole('link', { name: /Inquest（/ }).getAttribute('href')).toBe(
      'https://inquest.judexlabs.com/zh-cn',
    );
    expect(screen.getByRole('link', { name: /Docket/ }).getAttribute('href')).toBe(
      'https://docket.judexlabs.com',
    );
    expect(screen.getByRole('link', { name: '文档' }).getAttribute('href')).toBe('/zh-cn/docs');
    expect(screen.getByRole('link', { name: 'llms.txt' }).getAttribute('href')).toBe('/llms.txt');
    expect(screen.getByRole('link', { name: /GitHub/ }).getAttribute('href')).toBe(
      SITE_CONFIG.repoUrl,
    );
    expect(screen.getByRole('link', { name: /隐私政策/ }).getAttribute('href')).toBe(
      'https://judexlabs.com/zh-cn/privacy',
    );
    expect(screen.getByRole('link', { name: /Inquest 隐私/ }).getAttribute('href')).toBe(
      'https://judexlabs.com/zh-cn/privacy/inquest',
    );
    expect(
      screen.getByRole('link', { name: SITE_CONFIG.emails.support }).getAttribute('href'),
    ).toBe(`mailto:${SITE_CONFIG.emails.support}`);
  });
});

describe('DocsLayout, MiterPage & NotFoundView', () => {
  it('renders localized WCAG 2.5.3 mobile navigation label in DocsLayout', () => {
    const { rerender } = render(
      <DocsLayout title="Overview" description="Docs intro" locale="en" slug="" toc={[]}>
        <p>Body</p>
      </DocsLayout>,
    );

    expect(screen.getByRole('button', { name: 'Open navigation: Miter Docs' })).toBeTruthy();

    rerender(
      <DocsLayout title="概览" description="文档介绍" locale="zh-cn" slug="" toc={[]}>
        <p>正文</p>
      </DocsLayout>,
    );

    expect(screen.getByRole('button', { name: '打开导航: Miter 文档' })).toBeTruthy();
  });

  it('renders MiterPage with dual terminal sections and localized zh-cn scenario profiles', () => {
    const { container } = render(<MiterPage locale="zh-cn" />);

    expect(container.textContent).toContain('miter check --rendered');
    expect(container.textContent).toContain('miter explain miter/diagram/text-bbox-overflow');
    expect(screen.getByRole('link', { name: /浏览全部 7 件成品/i }).getAttribute('href')).toBe(
      '/zh-cn/examples',
    );
    expect(screen.getByRole('link', { name: /体验实时工作台/i }).getAttribute('href')).toBe(
      '/zh-cn/playground',
    );
    expect(container.textContent).toContain('内联 UI 图标');
    expect(container.textContent).toContain('架构图与流程图');
    expect(container.textContent).not.toContain('Inline UI icons');
    expect(container.textContent).not.toContain('Architecture & flow charts');
    expect(container.textContent).toContain('MTR-PARSE-001');
  });

  it('renders NotFoundView recovery links with data-pagefind-ignore', () => {
    const { container } = render(<NotFoundView locale="en" />);
    const section = container.querySelector('section');

    expect(section?.hasAttribute('data-pagefind-ignore')).toBe(true);
    expect(screen.getByRole('link', { name: 'Return Home' }).getAttribute('href')).toBe('/');
    expect(screen.getByRole('link', { name: 'Docs' }).getAttribute('href')).toBe('/docs');
    expect(screen.getByRole('link', { name: /GitHub/ }).getAttribute('href')).toBe(
      'https://github.com/judexlabs/miter',
    );
  });
});
