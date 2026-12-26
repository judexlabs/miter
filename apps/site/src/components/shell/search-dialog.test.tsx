import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import { normalizeSafeDocsUrl } from '@/components/rubric/docs/search-helpers';
import { SearchDialog, type PagefindModule } from './search-dialog';

afterEach(() => {
  cleanup();
});

function createFakePagefind(
  items: ReadonlyArray<{
    readonly id: string;
    readonly url: string;
    readonly title: string;
    readonly section?: string;
    readonly product?: string;
    readonly excerpt?: string;
  }>,
  calls?: { init: number; queries: string[] },
): PagefindModule {
  return {
    init: () => {
      if (calls) {
        calls.init += 1;
      }
    },
    search: async (query: string) => {
      if (calls) {
        calls.queries.push(query);
      }

      return {
        results: items.map((item) => ({
          id: item.id,
          data: async () => ({
            url: item.url,
            excerpt: item.excerpt,
            meta: {
              title: item.title,
              section: item.section,
              product: item.product,
            },
          }),
        })),
      };
    },
  };
}

describe('SearchDialog', () => {
  it('does not load Pagefind while closed', () => {
    let loads = 0;

    render(
      <SearchDialog
        open={false}
        onOpenChange={() => {}}
        locale="en"
        loadPagefind={async () => {
          loads += 1;
          return createFakePagefind([]);
        }}
      />,
    );

    expect(loads).toBe(0);
  });

  it('guards ArrowDown, ArrowUp, and Enter when status is not results', async () => {
    const navigated: string[] = [];
    const openStates: boolean[] = [];

    render(
      <SearchDialog
        open={true}
        onOpenChange={(next) => {
          openStates.push(next);
        }}
        locale="en"
        loadPagefind={async () => createFakePagefind([])}
        onNavigate={(url) => {
          navigated.push(url);
        }}
      />,
    );

    const input = await screen.findByRole('combobox', { name: 'Search documentation' });
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(input.getAttribute('aria-controls')).toBeNull();

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    fireEvent.keyDown(input, { key: 'Enter' });

    fireEvent.change(input, { target: { value: 'nonexistent-rule' } });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'No matching documentation pages found.',
    );

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(navigated).toEqual([]);
    expect(openStates).toEqual([]);
  });

  it('filters results to active locale, highlights safely, and navigates via keyboard', async () => {
    const calls = { init: 0, queries: [] as string[] };
    const navigated: string[] = [];
    const openStates: boolean[] = [];

    const fakePagefind = createFakePagefind(
      [
        {
          id: 'zh-1',
          url: '/zh-cn/docs/rules/index.html',
          title: '规则参考',
          section: 'Docs',
          excerpt: '检查 <mark>viewBox</mark> 裁剪',
        },
        {
          id: 'en-1',
          url: '/docs/index.html',
          title: 'Miter Overview',
          section: 'Docs',
          product: 'Miter',
          excerpt: 'Check <mark>viewBox</mark> without <img src=x onerror=alert(1)> tokens.',
        },
        {
          id: 'en-2',
          url: '/docs/rules/diagram/',
          title: 'Diagram & Rendered',
          product: 'Miter',
          excerpt: 'Verify <mark>viewBox</mark> geometry.',
        },
      ],
      calls,
    );

    render(
      <SearchDialog
        open={true}
        onOpenChange={(next) => {
          openStates.push(next);
        }}
        locale="en"
        loadPagefind={async () => fakePagefind}
        onNavigate={(url) => {
          navigated.push(url);
        }}
      />,
    );

    const input = await screen.findByRole('combobox', { name: 'Search documentation' });

    await waitFor(() => {
      expect(calls.init).toBe(1);
    });

    fireEvent.change(input, { target: { value: 'viewBox' } });

    const firstOption = await screen.findByRole('option', { name: /Miter Overview/i });
    const secondOption = await screen.findByRole('option', { name: /Diagram & Rendered/i });
    const listbox = screen.getByRole('listbox', { name: 'Search documentation' });

    expect(input.getAttribute('aria-controls')).toBe(listbox.id);
    expect(screen.queryByRole('option', { name: /规则参考/i })).toBeNull();
    expect(firstOption).toHaveTextContent('Docs');
    expect(secondOption).toHaveTextContent('Miter');
    expect(firstOption.querySelector('mark')?.textContent).toBe('viewBox');
    expect(firstOption.querySelector('img')).toBeNull();

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(secondOption.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(input, { key: 'Enter' });

    expect(navigated).toEqual(['/docs/rules/diagram']);
    expect(openStates).toEqual([false]);
  });

  it('shows localized zh-cn unavailable message without retrying when loadPagefind rejects', async () => {
    let attempts = 0;
    const failingLoader = async () => {
      attempts += 1;
      throw new Error('404 /pagefind/pagefind.js');
    };

    const { rerender } = render(
      <SearchDialog
        open={true}
        onOpenChange={() => {}}
        locale="zh-cn"
        loadPagefind={failingLoader}
      />,
    );

    expect(await screen.findByRole('status')).toHaveTextContent('当前环境暂无可用搜索索引。');

    const input = screen.getByRole('combobox', { name: '搜索文档' });
    fireEvent.change(input, { target: { value: 'viewBox' } });
    expect(await screen.findByRole('status')).toHaveTextContent('当前环境暂无可用搜索索引。');
    expect(attempts).toBe(1);

    rerender(
      <SearchDialog
        open={false}
        onOpenChange={() => {}}
        locale="zh-cn"
        loadPagefind={failingLoader}
      />,
    );
    rerender(
      <SearchDialog
        open={true}
        onOpenChange={() => {}}
        locale="zh-cn"
        loadPagefind={failingLoader}
      />,
    );

    expect(await screen.findByRole('status')).toHaveTextContent('当前环境暂无可用搜索索引。');
    expect(attempts).toBe(1);
  });

  it('collapses protocol-relative leading slashes and ignores stale loader rejections', async () => {
    expect(normalizeSafeDocsUrl('//evil.example/foo')).toBe('/evil.example/foo');
    expect(normalizeSafeDocsUrl('///docs/rules/index.html#intro')).toBe('/docs/rules#intro');

    function createDeferred<T>() {
      let resolve!: (value: T) => void;
      let reject!: (reason?: unknown) => void;
      const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
      });
      return { promise, resolve, reject };
    }

    const firstRejectDeferred = createDeferred<PagefindModule>();
    const secondLoaderDeferred = createDeferred<PagefindModule>();

    const { rerender } = render(
      <SearchDialog
        open={true}
        onOpenChange={() => {}}
        locale="en"
        loadPagefind={() => firstRejectDeferred.promise}
      />,
    );

    rerender(
      <SearchDialog
        open={true}
        onOpenChange={() => {}}
        locale="en"
        loadPagefind={() => secondLoaderDeferred.promise}
      />,
    );

    const input = await screen.findByRole('combobox', { name: 'Search documentation' });
    fireEvent.change(input, { target: { value: 'fresh' } });

    await act(async () => {
      firstRejectDeferred.reject(new Error('stale failure'));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.queryByText('Search index is unavailable in this environment.')).toBeNull();

    secondLoaderDeferred.resolve(
      createFakePagefind([
        {
          id: 'en-fresh',
          url: '/docs/quick-start',
          title: 'Quick Start',
          section: 'Docs',
          excerpt: 'Fresh <mark>result</mark>.',
        },
      ]),
    );

    expect(await screen.findByRole('option', { name: /Quick Start/i })).toBeInTheDocument();
  });
});
