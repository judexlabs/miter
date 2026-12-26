import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import { ECOSYSTEM_CATALOG_URL, STATIC_ECOSYSTEM_CATALOG } from '@/lib/ecosystem/catalog';
import type { EcosystemCatalog } from '@/lib/ecosystem/types';
import { EcosystemSwitcher, isExternalShellHref } from './ecosystem-switcher';
import {
  ECOSYSTEM_CACHE_KEY,
  ECOSYSTEM_CACHE_TTL_MS,
  type EcosystemFetcher,
  type EcosystemStorage,
} from './use-ecosystem-catalog';

function createMemoryStorage(initial: Record<string, string> = {}): EcosystemStorage & {
  readonly data: Map<string, string>;
} {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    data,
    getItem(key: string): string | null {
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      data.set(key, value);
    },
  };
}

function createThrowingStorage(): EcosystemStorage {
  return {
    getItem(): string | null {
      throw new DOMException('Access is denied for this document.', 'SecurityError');
    },
    setItem(): void {
      throw new DOMException('Access is denied for this document.', 'SecurityError');
    },
  };
}

function createLiveCatalog(): EcosystemCatalog {
  return {
    ...STATIC_ECOSYSTEM_CATALOG,
    items: STATIC_ECOSYSTEM_CATALOG.items.map((item) => ({ ...item })),
  };
}

afterEach(() => {
  cleanup();
});

describe('EcosystemSwitcher', () => {
  it('renders cleanly during SSR with zero network calls', () => {
    let fetchCalls = 0;
    const fetcher: EcosystemFetcher = async () => {
      fetchCalls += 1;
      return new Response(JSON.stringify(STATIC_ECOSYSTEM_CATALOG), { status: 200 });
    };

    const html = renderToString(
      <EcosystemSwitcher
        currentProductId="miter"
        locale="en"
        fetcher={fetcher}
        storage={createMemoryStorage()}
      />,
    );

    expect(html).toContain('Miter');
    expect(html).toContain('aria-label="Miter — Products"');
    expect(fetchCalls).toBe(0);
  });

  it('opens popover with Judex Labs org link, both groups, all 7 products, miter aria-current + hrefOverrides, and 2 In Dev badges', async () => {
    render(
      <EcosystemSwitcher
        currentProductId="miter"
        locale="en"
        catalogUrl={null}
        hrefOverrides={{ miter: '/' }}
        storage={createMemoryStorage()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Miter — Products' }));

    const orgLink = await screen.findByRole('link', { name: /Judex Labs/i });
    expect(orgLink).toHaveAttribute('href', 'https://judexlabs.com');
    expect(orgLink).toHaveAttribute('target', '_blank');
    expect(orgLink).toHaveAttribute('rel', 'noopener noreferrer');

    expect(screen.getByText('Core Pipeline')).toBeInTheDocument();
    expect(screen.getByText('Craft & Foundation')).toBeInTheDocument();

    const docketLink = screen.getByRole('link', { name: /Docket/i });
    const remandLink = screen.getByRole('link', { name: /Remand/i });
    const inquestLink = screen.getByRole('link', { name: /Inquest/i });
    const rubricLink = screen.getByRole('link', { name: /Rubric/i });
    const miterLink = screen.getByRole('link', { name: /Miter/i });
    const assizeLink = screen.getByRole('link', { name: /Assize/i });
    const rostraLink = screen.getByRole('link', { name: /Rostra/i });

    expect(docketLink).toHaveAttribute('href', 'https://docket.judexlabs.com');
    expect(remandLink).toHaveAttribute('href', 'https://remand.judexlabs.com');
    expect(inquestLink).toHaveAttribute('href', 'https://inquest.judexlabs.com');
    expect(rubricLink).toHaveAttribute('href', 'https://rubric.judexlabs.com');
    expect(miterLink).toHaveAttribute('href', '/');
    expect(miterLink).toHaveAttribute('aria-current', 'page');
    expect(miterLink.getAttribute('target')).toBeNull();
    expect(assizeLink).toHaveAttribute('href', 'https://github.com/judexlabs/assize');
    expect(rostraLink).toHaveAttribute('href', 'https://github.com/judexlabs/rostra');

    expect(screen.getAllByText('In Dev')).toHaveLength(2);
    expect(miterLink).not.toHaveTextContent('In Dev');
    expect(assizeLink).toHaveTextContent('In Dev');
    expect(rostraLink).toHaveTextContent('In Dev');
  });

  it('renders localized zh-cn labels, keeps hrefOverrides winning, and shows 开发中 for assize & rostra', async () => {
    const requests: Array<{ url: string; credentials: RequestCredentials | undefined }> = [];
    const storage = createMemoryStorage();
    const liveCatalog = createLiveCatalog();

    const fetcher: EcosystemFetcher = async (url, init) => {
      requests.push({ url, credentials: init?.credentials });
      return new Response(JSON.stringify(liveCatalog), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };

    render(
      <EcosystemSwitcher
        currentProductId="miter"
        locale="zh-cn"
        hrefOverrides={{ miter: '/zh-cn' }}
        fetcher={fetcher}
        storage={storage}
      />,
    );

    await waitFor(() => {
      expect(requests).toEqual([
        { url: 'https://judexlabs.com/ecosystem.json', credentials: 'omit' },
      ]);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Miter — 产品' }));

    const miterLink = await screen.findByRole('link', { name: /Miter/i });
    expect(miterLink).toHaveAttribute('href', '/zh-cn');
    expect(miterLink.getAttribute('target')).toBeNull();
    expect(miterLink).toHaveAttribute('aria-current', 'page');

    const remandLink = screen.getByRole('link', { name: /Remand/i });
    expect(remandLink).toHaveAttribute('href', 'https://remand.judexlabs.com/zh-cn');

    const assizeLink = screen.getByRole('link', { name: /Assize/i });
    const rostraLink = screen.getByRole('link', { name: /Rostra/i });
    expect(screen.getAllByText('开发中')).toHaveLength(2);
    expect(assizeLink).toHaveTextContent('开发中');
    expect(rostraLink).toHaveTextContent('开发中');
    expect(storage.data.has(ECOSYSTEM_CACHE_KEY)).toBe(true);
  });

  it('uses fresh sessionStorage cache without refetching and ignores expired cache', async () => {
    const liveCatalog = createLiveCatalog();
    let fetchCalls = 0;
    const fetcher: EcosystemFetcher = async () => {
      fetchCalls += 1;
      return new Response(JSON.stringify(liveCatalog), { status: 200 });
    };

    const freshStorage = createMemoryStorage({
      [ECOSYSTEM_CACHE_KEY]: JSON.stringify({
        url: ECOSYSTEM_CATALOG_URL,
        fetchedAt: Date.now() - 1000,
        catalog: liveCatalog,
      }),
    });

    const { unmount } = render(
      <EcosystemSwitcher
        currentProductId="miter"
        locale="en"
        fetcher={fetcher}
        storage={freshStorage}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Miter — Products' }));
    expect(await screen.findByRole('link', { name: /Miter/i })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(fetchCalls).toBe(0);
    unmount();

    const expiredStorage = createMemoryStorage({
      [ECOSYSTEM_CACHE_KEY]: JSON.stringify({
        url: ECOSYSTEM_CATALOG_URL,
        fetchedAt: Date.now() - ECOSYSTEM_CACHE_TTL_MS - 1000,
        catalog: STATIC_ECOSYSTEM_CATALOG,
      }),
    });

    render(
      <EcosystemSwitcher
        currentProductId="miter"
        locale="en"
        fetcher={fetcher}
        storage={expiredStorage}
      />,
    );

    await waitFor(() => {
      expect(fetchCalls).toBe(1);
    });
  });

  it('treats protocol-relative URLs as external with noopener noreferrer', async () => {
    expect(isExternalShellHref('//example.com')).toBe(true);
    expect(isExternalShellHref('//')).toBe(false);
    expect(isExternalShellHref('/docs')).toBe(false);

    render(
      <EcosystemSwitcher
        currentProductId="miter"
        locale="en"
        catalogUrl={null}
        hrefOverrides={{ portal: '//example.com/portal' }}
        storage={createMemoryStorage()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Miter — Products' }));
    const orgLink = await screen.findByRole('link', { name: /Judex Labs/i });
    expect(orgLink).toHaveAttribute('target', '_blank');
    expect(orgLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('survives throwing SecurityError storage and rejected fetch without crashing', async () => {
    let attempts = 0;
    const fetcher: EcosystemFetcher = async () => {
      attempts += 1;
      throw new TypeError('Failed to fetch');
    };

    render(
      <EcosystemSwitcher
        currentProductId="miter"
        locale="en"
        fetcher={fetcher}
        storage={createThrowingStorage()}
      />,
    );

    await waitFor(() => {
      expect(attempts).toBe(1);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Miter — Products' }));
    expect(await screen.findByRole('link', { name: /Miter/i })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getAllByText('In Dev')).toHaveLength(2);
  });
});
