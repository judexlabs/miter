import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { ALL_CANONICAL_ROUTES, EN_CANONICAL_ROUTES } from '../src/config/routes.ts';
import { MITER_SITE_DATA } from '../src/data/site-data.ts';
import { getAlternateUrls, getCanonicalUrl } from '../src/i18n/urls.ts';

const SITE_ROOT = path.resolve(import.meta.dirname, '..');
const REPO_ROOT = path.resolve(SITE_ROOT, '..', '..');
const DIST_DIR = path.join(SITE_ROOT, 'dist');
const EXPECTED_PER_LOCALE = EN_CANONICAL_ROUTES.length;
const EXPECTED_CANONICAL = ALL_CANONICAL_ROUTES.length;
const EXPECTED_HTML = EXPECTED_CANONICAL + 1;

const DIRECTORY_INDEX_PATHS = new Set([
  '',
  'docs',
  'docs/rules',
  'zh-cn',
  'zh-cn/docs',
  'zh-cn/docs/rules',
]);

// WHY: Assemble needles dynamically so this test file never matches its own scan.
const LOCAL_HOME_NEEDLES: readonly string[] = [
  ['/', 'Users', '/'].join(''),
  ['/', 'home', '/'].join(''),
];

const FORBIDDEN_PUBLIC_TOKENS: readonly string[] = [
  ['file:', '..', '/'].join(''),
  ...LOCAL_HOME_NEEDLES,
  ['docs/', 'superpowers', '/'].join(''),
  ['inquest', '-', 'private'].join(''),
  ['judexlabs/', 'cur', 'ia'].join(''),
  ['cur', 'ia.judexlabs.com'].join(''),
  ['id.', 'judexlabs.com'].join(''),
  ['.github', '-', 'private'].join(''),
  ['@judexlabs/', 'inquest-', 'core'].join(''),
  ['@judexlabs/', 'inquest-', 'extension'].join(''),
  ['@judexlabs/', 'cur', 'ia-contract'].join(''),
];

const TEXT_EXTENSIONS = new Set([
  '',
  '.cjs',
  '.css',
  '.html',
  '.js',
  '.json',
  '.jsonc',
  '.md',
  '.mjs',
  '.mts',
  '.svg',
  '.ts',
  '.txt',
  '.vue',
  '.xml',
]);

const STATIC_EXTENSIONS = new Set(['.png', '.svg', '.txt', '.xml']);

const ROOT_MARKDOWN_ROUTES = [
  'index.md',
  'icons.md',
  'examples.md',
  'playground.md',
  '404.md',
  'zh-cn/index.md',
  'zh-cn/icons.md',
  'zh-cn/examples.md',
  'zh-cn/playground.md',
] as const;

function walkFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkFiles(fullPath));
    else if (entry.isFile()) results.push(fullPath);
  }
  return results.toSorted();
}

function readDistFile(relativePath: string): string {
  return fs.readFileSync(path.join(DIST_DIR, relativePath), 'utf8');
}

function resolveHtmlTarget(pathname: string): string {
  const clean = pathname.replace(/^\/+|\/+$/g, '');
  if (clean === '404') return path.join(DIST_DIR, '404.html');
  if (DIRECTORY_INDEX_PATHS.has(clean)) {
    return clean === ''
      ? path.join(DIST_DIR, 'index.html')
      : path.join(DIST_DIR, clean, 'index.html');
  }
  return path.join(DIST_DIR, `${clean}.html`);
}

function getIdsFromFile(filePath: string, cache: Map<string, Set<string>>): Set<string> {
  let cached = cache.get(filePath);
  if (cached === undefined) {
    const content = fs.readFileSync(filePath, 'utf8');
    cached = new Set([...content.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1] ?? ''));
    cache.set(filePath, cached);
  }
  return cached;
}

function parseSitemapUrlBlocks(xml: string) {
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => {
    const block = match[1] ?? '';
    const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1]?.trim() ?? '';
    const alternates = new Map(
      [...block.matchAll(/<xhtml:link\b[^>]*hreflang="([^"]+)"[^>]*href="([^"]+)"[^>]*\/?>/g)].map(
        (alt) => [alt[1] ?? '', alt[2] ?? ''],
      ),
    );
    return { loc, alternates };
  });
}

function stripFencedCodeBlocks(markdown: string): string {
  const kept: string[] = [];
  let activeFence: { char: '`' | '~'; len: number } | null = null;
  for (const line of markdown.replaceAll('\r\n', '\n').split('\n')) {
    if (activeFence === null) {
      const openMatch = line.match(/^[ \t]*(`{3,}|~{3,})(.*)$/);
      if (openMatch !== null) {
        const marker = openMatch[1] ?? '';
        const info = openMatch[2] ?? '';
        const char = marker[0] as '`' | '~';
        if (!(char === '`' && info.includes('`'))) {
          activeFence = { char, len: marker.length };
          continue;
        }
      }
      kept.push(line);
      continue;
    }
    if (new RegExp(`^[ \\t]*${activeFence.char}{${activeFence.len},}[ \\t]*$`).test(line)) {
      activeFence = null;
    }
  }
  return kept.join('\n');
}

function stripNonProseHtml(html: string): string {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<pre\b[\s\S]*?<\/pre>/gi, ' ')
    .replace(/<code\b[\s\S]*?<\/code>/gi, ' ');
}

describe('built VitePress artifacts, SEO head, sitemap, and headers', () => {
  it('emits exactly 35 HTML files (17 EN + 17 ZH-CN + flat 404.html), zero pagefind/, and required static endpoints', () => {
    expect(EXPECTED_PER_LOCALE).toBe(17);
    expect(EXPECTED_CANONICAL).toBe(34);
    expect(EXPECTED_HTML).toBe(35);
    expect(fs.existsSync(path.join(DIST_DIR, '404'))).toBe(false);
    expect(fs.existsSync(path.join(DIST_DIR, 'pagefind'))).toBe(false);

    const requiredFiles = [
      'index.html',
      'icons.html',
      'examples.html',
      'playground.html',
      'zh-cn/index.html',
      'zh-cn/icons.html',
      'zh-cn/examples.html',
      'zh-cn/playground.html',
      'docs/index.html',
      'docs/rules/index.html',
      'zh-cn/docs/index.html',
      'zh-cn/docs/rules/index.html',
      '404.html',
      'llms.txt',
      'llms-full.txt',
      'sitemap.xml',
      'robots.txt',
      '_headers',
    ];

    for (const rel of requiredFiles) {
      expect(fs.existsSync(path.join(DIST_DIR, rel)), `expected dist/${rel}`).toBe(true);
    }

    for (const route of ALL_CANONICAL_ROUTES) {
      const target = resolveHtmlTarget(route);
      expect(fs.existsSync(target), `expected ${path.relative(SITE_ROOT, target)}`).toBe(true);
    }

    const htmlFiles = walkFiles(DIST_DIR).filter((file) => file.endsWith('.html'));
    expect(htmlFiles).toHaveLength(EXPECTED_HTML);
  });

  it('emits transformHead SEO tags on all 34 canonical pages and noindex on 404.html', () => {
    for (const route of ALL_CANONICAL_ROUTES) {
      const html = fs.readFileSync(resolveHtmlTarget(route), 'utf8');
      const expectedCanonical = getCanonicalUrl(route);
      const expectedAlts = getAlternateUrls(route);

      expect(html, `${route} canonical`).toContain(
        `<link rel="canonical" href="${expectedCanonical}">`,
      );
      expect(html, `${route} en hreflang`).toContain(
        `<link rel="alternate" hreflang="en" href="${expectedAlts.en}">`,
      );
      expect(html, `${route} zh-Hans hreflang`).toContain(
        `<link rel="alternate" hreflang="zh-Hans" href="${expectedAlts.zhHans}">`,
      );
      expect(html, `${route} x-default hreflang`).toContain(
        `<link rel="alternate" hreflang="x-default" href="${expectedAlts.xDefault}">`,
      );
      expect(html, `${route} og:image`).toContain(
        '<meta property="og:image" content="https://miter.judexlabs.com/og-image.png">',
      );
      expect(html, `${route} Organization JSON-LD`).toContain('"@type":"Organization"');
      expect(html, `${route} should not be noindex`).not.toContain('content="noindex"');
    }

    const notFoundHtml = readDistFile('404.html');
    expect(notFoundHtml).toContain('<meta name="robots" content="noindex">');
    expect(notFoundHtml).not.toContain('rel="canonical"');
    expect(notFoundHtml).not.toContain('rel="alternate"');
  });

  it('emits org security headers in _headers and miter sitemap URL in robots.txt', () => {
    const headers = readDistFile('_headers');
    expect(headers).toContain('X-Content-Type-Options: nosniff');
    expect(headers).toContain('Referrer-Policy: strict-origin-when-cross-origin');
    expect(headers).toContain('X-Frame-Options: DENY');

    const robots = readDistFile('robots.txt');
    expect(robots).toContain('Sitemap: https://miter.judexlabs.com/sitemap.xml');
    expect(robots).not.toContain('sitemap-index.xml');
  });

  it('emits 34 slashless miter.judexlabs.com sitemap.xml entries with hreflang alternates and zero /404', () => {
    const xml = readDistFile('sitemap.xml');
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    const entries = parseSitemapUrlBlocks(xml);
    expect(entries).toHaveLength(EXPECTED_CANONICAL);

    const byLoc = new Map(entries.map((entry) => [entry.loc, entry.alternates]));
    for (const entry of entries) {
      expect(entry.loc).toMatch(/^https:\/\/miter\.judexlabs\.com(\/|$)/);
      expect(entry.loc).not.toContain('/404');
    }

    const trailingSlashLocs = entries
      .map((entry) => entry.loc)
      .filter((loc) => loc !== 'https://miter.judexlabs.com/' && loc.endsWith('/'));
    expect(trailingSlashLocs).toEqual([]);

    for (const route of ALL_CANONICAL_ROUTES) {
      const loc = getCanonicalUrl(route);
      const expected = getAlternateUrls(route);
      const actual = byLoc.get(loc);
      expect(actual, `missing sitemap entry ${loc}`).toBeDefined();
      expect(actual?.get('en'), `${loc} en alternate`).toBe(expected.en);
      expect(actual?.get('zh-Hans'), `${loc} zh-Hans alternate`).toBe(expected.zhHans);
      expect(actual?.get('x-default'), `${loc} x-default alternate`).toBe(expected.xDefault);
    }
  });

  it('escapes v-html entities in VPHomeHero/VPHomeFeatures with zero -amp- ids or double-escaped aria-labels', () => {
    const enHome = readDistFile('index.html');
    const zhHome = readDistFile('zh-cn/index.html');

    expect(enHome).toContain('Precision SVG &amp; motion geometry verification.');
    expect(enHome).toContain('&lt;defs&gt; ID collisions');
    expect(enHome).toContain('Spec-Compiled Craft &amp; MCP Loop');
    expect(enHome).toContain('judex-switcher-trigger');
    expect(enHome).toContain('aria-label="Miter — Products"');
    expect(zhHome).toContain('精确的 SVG 与动效几何校验。');
    expect(zhHome).toContain('&lt;defs&gt; ID 冲突');

    for (const [label, html] of [
      ['index.html', enHome],
      ['zh-cn/index.html', zhHome],
    ] as const) {
      const vpDocMatch = /class="[^"]*\bvp-doc\b[^"]*"/.exec(html);
      const vpDocStart = vpDocMatch?.index ?? -1;
      const heroAndFeatures = html.slice(html.indexOf('VPHomeHero'), vpDocStart);
      expect(vpDocStart, `${label} missing vp-doc region`).toBeGreaterThan(0);
      expect(heroAndFeatures.length, `${label} missing hero/features region`).toBeGreaterThan(0);

      for (const bdiMatch of heroAndFeatures.matchAll(/<bdi\b[^>]*>([\s\S]*?)<\/bdi>/g)) {
        const inner = bdiMatch[1] ?? '';
        expect(inner, `${label} unescaped HTML tag inside <bdi>`).not.toMatch(/<[a-zA-Z/]/);
        expect(inner, `${label} bare ampersand inside <bdi>`).not.toMatch(
          /&(?!(?:amp|lt|gt|quot|#\d+|#x[0-9a-f]+);)/i,
        );
      }

      for (const textMatch of heroAndFeatures.matchAll(
        /<span\b[^>]*class="text"[^>]*>([\s\S]*?)<\/span>/g,
      )) {
        const inner = textMatch[1] ?? '';
        expect(inner, `${label} unescaped HTML tag inside hero text`).not.toMatch(/<[a-zA-Z/]/);
        expect(inner, `${label} bare ampersand inside hero text`).not.toMatch(
          /&(?!(?:amp|lt|gt|quot|#\d+|#x[0-9a-f]+);)/i,
        );
      }

      const vpDoc = html.slice(vpDocStart);
      expect(vpDoc, `${label} -amp- heading id`).not.toMatch(
        /<h[1-6]\b[^>]*\bid="[^"]*-amp-[^"]*"/i,
      );
      expect(vpDoc, `${label} double-escaped aria-label`).not.toMatch(
        /\baria-label="[^"]*&amp;amp;[^"]*"/i,
      );
    }
  });

  it('sets aria-current="page" and exact prev/next pagers on all 4 directory-index pages', () => {
    const cases: ReadonlyArray<{
      route: string;
      activeHref: string;
      prevHref: string | undefined;
      nextHref: string | undefined;
    }> = [
      {
        route: '/docs',
        activeHref: '/docs/',
        prevHref: undefined,
        nextHref: '/docs/installation',
      },
      {
        route: '/docs/rules',
        activeHref: '/docs/rules/',
        prevHref: '/docs/icon-motion',
        nextHref: '/docs/rules/core',
      },
      {
        route: '/zh-cn/docs',
        activeHref: '/zh-cn/docs/',
        prevHref: undefined,
        nextHref: '/zh-cn/docs/installation',
      },
      {
        route: '/zh-cn/docs/rules',
        activeHref: '/zh-cn/docs/rules/',
        prevHref: '/zh-cn/docs/icon-motion',
        nextHref: '/zh-cn/docs/rules/core',
      },
    ];

    for (const item of cases) {
      const html = fs.readFileSync(resolveHtmlTarget(item.route), 'utf8');
      expect(html, `${item.route} active sidebar link`).toContain(
        `href="${item.activeHref}" aria-current="page"`,
      );

      const pagerSection = html.match(/<nav class="prev-next"[\s\S]*?<\/nav>/)?.[0] ?? '';
      expect(pagerSection, `${item.route} missing prev-next nav`).not.toBe('');

      const prevHref = pagerSection.match(
        /class="[^"]*pager-link prev[^"]*"[^>]*href="([^"]+)"/,
      )?.[1];
      const nextHref = pagerSection.match(
        /class="[^"]*pager-link next[^"]*"[^>]*href="([^"]+)"/,
      )?.[1];
      expect(prevHref, `${item.route} prev pager`).toBe(item.prevHref);
      expect(nextHref, `${item.route} next pager`).toBe(item.nextHref);
    }
  });

  it('orders CSS cascade layers with __vitepress_base before utilities and zero unlayered resets', () => {
    const cssFiles = walkFiles(path.join(DIST_DIR, 'assets')).filter((f) => f.endsWith('.css'));
    expect(cssFiles.length).toBeGreaterThan(0);

    const combinedCss = cssFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
    const baseLayerIdx = combinedCss.indexOf('@layer __vitepress_base{');
    const utilitiesLayerIdx = combinedCss.indexOf('@layer utilities{');

    expect(baseLayerIdx, 'expected @layer __vitepress_base{').toBeGreaterThanOrEqual(0);
    expect(utilitiesLayerIdx, 'expected @layer utilities{').toBeGreaterThan(baseLayerIdx);

    const customCss = fs.readFileSync(path.join(SITE_ROOT, '.vitepress/theme/custom.css'), 'utf8');
    expect(customCss).not.toMatch(/^\s*(?:h[1-6]|p|button|a|pre)\s*(?:,\s*[a-z0-9]+\s*)*\{/m);
    expect(customCss).not.toMatch(/transition\s*:\s*all\b/i);
    expect(customCss).not.toMatch(/\btransition-all\b/);
  });

  it('renders /icons, /examples, and /playground (EN & ZH-CN) inside VPPage outside .vp-doc', () => {
    for (const rel of ['icons.html', 'zh-cn/icons.html'] as const) {
      const html = readDistFile(rel);
      expect(html, `${rel} missing VPPage`).toContain('class="VPPage"');
      expect(html, `${rel} should not wrap in vp-doc`).not.toMatch(/class="[^"]*\bvp-doc\b/);
      expect(html, `${rel} missing animated bell icon`).toContain('data-miter-scope=');
      expect(html, `${rel} missing loader-circle`).toContain('loader-circle');
      expect(html, `${rel} missing prefers-reduced-motion`).toContain('prefers-reduced-motion');
      const iframeTag = html.match(/<iframe\b[^>]*>/i)?.[0] ?? '';
      expect(iframeTag, `${rel} missing sandboxed playground iframe`).not.toBe('');
      const sandboxAttr = iframeTag.match(/\bsandbox="([^"]*)"/i)?.[1];
      expect(sandboxAttr, `${rel} embedded playground must use opaque sandbox=""`).toBe('');
    }

    const motionPlaygroundSrc = fs.readFileSync(
      path.join(SITE_ROOT, '.vitepress/theme/components/playground/SvgMotionPlayground.vue'),
      'utf8',
    );
    expect(motionPlaygroundSrc, 'SvgMotionPlayground must never use v-html').not.toContain(
      'v-html',
    );

    for (const rel of ['examples.html', 'zh-cn/examples.html'] as const) {
      const html = readDistFile(rel);
      expect(html, `${rel} missing VPPage`).toContain('class="VPPage"');
      expect(html, `${rel} should not wrap in vp-doc`).not.toMatch(/class="[^"]*\bvp-doc\b/);
      expect(html, `${rel} missing edge-verify-pipeline`).toContain('MITER VERIFICATION PIPELINE');
      expect(html, `${rel} missing release-scorecard-banner`).toContain('RELEASE QUALITY GATE');
      expect(html, `${rel} missing playground link`).toContain(
        'playground?example=edge-verify-pipeline',
      );
    }

    for (const rel of ['playground.html', 'zh-cn/playground.html'] as const) {
      const html = readDistFile(rel);
      expect(html, `${rel} missing VPPage`).toContain('class="VPPage"');
      expect(html, `${rel} should not wrap in vp-doc`).not.toMatch(/class="[^"]*\bvp-doc\b/);
      const iframeTag = html.match(/<iframe\b[^>]*>/i)?.[0] ?? '';
      expect(iframeTag, `${rel} missing iframe tag`).not.toBe('');
      const sandboxAttr = iframeTag.match(/\bsandbox="([^"]*)"/i)?.[1] ?? '';
      expect(sandboxAttr, `${rel} sandbox attr`).toBe('allow-same-origin');
      expect(sandboxAttr, `${rel} must not allow-scripts`).not.toContain('allow-scripts');
      expect(html, `${rel} missing PASS status`).toContain(
        rel.startsWith('zh-cn/') ? '通过' : 'PASS',
      );
    }
  });
});

describe('llms.txt, llms-full.txt, and RuleIndexTable anchors', () => {
  it('covers all 20 rules and 7 MCP tools in llms with zero leaked tags or ::: fences', () => {
    const llmsIndex = readDistFile('llms.txt');
    const llmsFull = readDistFile('llms-full.txt');
    const combined = `${llmsIndex}\n${llmsFull}`;

    expect(llmsIndex).toContain('# Miter');
    expect(llmsIndex).toContain(MITER_SITE_DATA.cliVersion);
    expect(llmsIndex).toContain('https://miter.judexlabs.com/llms-full.txt');
    expect(llmsIndex).toContain('https://miter.judexlabs.com/icons');
    expect(llmsIndex).toContain('https://miter.judexlabs.com/examples');
    expect(llmsIndex).toContain('https://miter.judexlabs.com/playground');
    expect(llmsIndex).toContain('https://miter.judexlabs.com/docs');
    expect(llmsIndex).toContain('https://github.com/judexlabs/miter');

    const leakedTagPattern =
      /<\/?(?:Docs[A-Za-z]+|Aside|ProductVersion|UpstreamCount|RuleIndexTable|IconsPage|ExamplesPage|PlaygroundPage|Tabs|TabItem|Card|CardGrid|Steps|Badge)\b/;

    for (const [label, content] of [
      ['llms.txt', llmsIndex],
      ['llms-full.txt', llmsFull],
    ] as const) {
      const outsideFences = stripFencedCodeBlocks(content);
      expect(outsideFences, `${label} leaked Vue/MDX tag`).not.toMatch(leakedTagPattern);
      expect(outsideFences, `${label} leaked raw container fence`).not.toMatch(/^:::/m);
    }

    expect(MITER_SITE_DATA.rules).toHaveLength(20);
    for (const rule of MITER_SITE_DATA.rules) {
      expect(llmsFull, `llms-full.txt missing rule ${rule.id}`).toContain(rule.id);
    }

    expect(MITER_SITE_DATA.mcpTools).toHaveLength(7);
    for (const tool of MITER_SITE_DATA.mcpTools) {
      expect(llmsFull, `llms-full.txt missing MCP tool ${tool.name}`).toContain(tool.name);
    }

    expect(combined).toContain('https://miter.judexlabs.com/docs/rules/');
    expect(llmsIndex).not.toMatch(/5-tool|5 MCP tools|src\/content\/docs\//);
    expect(llmsFull).not.toMatch(/5-tool|5 MCP tools|src\/content\/docs\//);
  });

  it('resolves all 40 RuleIndexTable anchor links (20 EN + 20 ZH-CN) to target heading ids', () => {
    const idCache = new Map<string, Set<string>>();
    const issues: string[] = [];
    let resolvedCount = 0;

    for (const rel of ['docs/rules/index.html', 'zh-cn/docs/rules/index.html'] as const) {
      const html = readDistFile(rel);
      const hrefs = [
        ...html.matchAll(/<a\b[^>]*\bhref="([^"]*\/docs\/rules\/[^"#]+#[^"]+)"/gi),
      ].map((match) => match[1] ?? '');

      expect(hrefs, `${rel} should expose 20 RuleIndexTable anchors`).toHaveLength(20);

      for (const rawHref of hrefs) {
        const [pathname = '', rawHash = ''] = rawHref.split('#');
        const targetFile = resolveHtmlTarget(pathname);
        const hash = decodeURIComponent(rawHash);
        if (!fs.existsSync(targetFile)) {
          issues.push(`${rel}: missing rule target "${rawHref}"`);
          continue;
        }
        if (!getIdsFromFile(targetFile, idCache).has(hash)) {
          issues.push(`${rel}: missing anchor id "${hash}" for "${rawHref}"`);
          continue;
        }
        resolvedCount += 1;
      }
    }

    expect(issues).toEqual([]);
    expect(resolvedCount).toBe(40);
  });
});

describe('dual licensing, hygiene, and internal link integrity', () => {
  it('ships CC BY 4.0 in root LICENSE-DOCS and reserves trademarks in NOTICE', () => {
    const licenseDocs = fs.readFileSync(path.join(REPO_ROOT, 'LICENSE-DOCS'), 'utf8');
    const notice = fs.readFileSync(path.join(REPO_ROOT, 'NOTICE'), 'utf8');

    expect(licenseDocs).toContain('Attribution 4.0 International');
    expect(notice).toMatch(/trademarks?.*All rights\s+in these\s+marks\s+are reserved/is);
    expect(notice).toContain('MIT');
    expect(notice).toContain('CC BY 4.0');
    expect(notice).toContain('OFL-1.1');
  });

  it('has zero /docs/miter links, zero native <select>, zero api/versions, and zero forbidden/local tokens', () => {
    const sourceFiles = [
      ...['.vitepress', 'src', 'public', 'docs', 'zh-cn/docs'].flatMap((dir) =>
        walkFiles(path.join(SITE_ROOT, dir)),
      ),
      ...ROOT_MARKDOWN_ROUTES.map((name) => path.join(SITE_ROOT, name)),
      ...['package.json', 'tsconfig.json', 'vite.config.ts', 'wrangler.jsonc'].map((name) =>
        path.join(SITE_ROOT, name),
      ),
    ].filter((file) => {
      const normalized = file.replaceAll(path.sep, '/');
      if (normalized.includes('/.vitepress/cache/') || normalized.includes('/.vitepress/dist/')) {
        return false;
      }
      const ext = path.extname(file);
      return TEXT_EXTENSIONS.has(ext) && (ext !== '' || path.basename(file) === '_headers');
    });

    const distFiles = walkFiles(DIST_DIR).filter((file) =>
      ['.html', '.txt', '.xml', '.js', '.css'].includes(path.extname(file)),
    );

    const violations: string[] = [];

    for (const file of [...sourceFiles, ...distFiles]) {
      const content = fs.readFileSync(file, 'utf8');
      const rel = path.relative(REPO_ROOT, file).replaceAll(path.sep, '/');

      if (file.endsWith('.html')) {
        for (const match of content.matchAll(/\bhref="([^"]*)"/gi)) {
          const href = match[1] ?? '';
          if (href.includes('/docs/miter')) {
            violations.push(`${rel}: forbidden href "${href}"`);
          }
        }
        if (/<select\b/i.test(content)) {
          violations.push(`${rel}: contains OS-native <select>`);
        }
        for (const match of content.matchAll(/<svg\b[^>]*>([\s\S]*?)<\/svg>/gi)) {
          if ((match[1] ?? '').trim() === '') {
            violations.push(`${rel}: empty <svg>`);
          }
        }
        for (const match of content.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
          const inner = (match[1] ?? '').trim();
          if (inner === '') violations.push(`${rel}: empty <p> element`);
          if (/<p\b/i.test(inner)) violations.push(`${rel}: nested <p> element`);
        }
        const proseOnly = stripNonProseHtml(content).replace(/<[^>]+>/g, ' ');
        if (proseOnly.includes('**')) {
          violations.push(`${rel}: literal "**" found in rendered prose`);
        }
      }

      if (sourceFiles.includes(file)) {
        if (/<select\b/i.test(content)) {
          violations.push(`${rel}: contains OS-native <select>`);
        }
        if (content.includes('api/versions')) {
          violations.push(`${rel}: contains "api/versions"`);
        }
        if (content.includes('versions-provider')) {
          violations.push(`${rel}: contains "versions-provider"`);
        }
      }

      for (const token of FORBIDDEN_PUBLIC_TOKENS) {
        if (content.includes(token)) {
          violations.push(`${rel}: contains forbidden token "${token}"`);
        }
      }
    }

    for (const corpus of ['llms.txt', 'llms-full.txt'] as const) {
      if (readDistFile(corpus).includes('/docs/miter')) {
        violations.push(`${corpus}: contains "/docs/miter"`);
      }
    }

    expect(violations).toEqual([]);
  });

  it('resolves every internal <a href="/..."> and #fragment across all 34 canonical HTML pages', () => {
    const idCache = new Map<string, Set<string>>();
    const issues: string[] = [];

    for (const route of ALL_CANONICAL_ROUTES) {
      const file = resolveHtmlTarget(route);
      const html = fs.readFileSync(file, 'utf8');

      for (const match of html.matchAll(/<a\b[^>]*\bhref="(#[^"]*)"/gi)) {
        const rawHref = match[1] ?? '';
        const hash = decodeURIComponent(rawHref.slice(1));
        if (hash.length > 0 && !getIdsFromFile(file, idCache).has(hash)) {
          issues.push(`${route}: broken same-page anchor "${rawHref}"`);
        }
      }

      for (const match of html.matchAll(/<a\b[^>]*\bhref="(\/(?!\/)[^"]*)"/gi)) {
        const rawHref = match[1] ?? '';
        const [pathname = '', rawHash] = rawHref.split('#');
        const cleanPath = pathname.split('?')[0] ?? '';

        if (STATIC_EXTENSIONS.has(path.extname(cleanPath)) || cleanPath.startsWith('/assets/')) {
          const assetFile = path.join(DIST_DIR, cleanPath.replace(/^\/+/, ''));
          if (!fs.existsSync(assetFile)) {
            issues.push(`${route}: missing static target "${rawHref}"`);
          }
          continue;
        }

        const targetFile = resolveHtmlTarget(cleanPath);
        if (!fs.existsSync(targetFile)) {
          issues.push(`${route}: broken internal link "${rawHref}"`);
          continue;
        }

        if (rawHash !== undefined && rawHash.length > 0) {
          const hash = decodeURIComponent(rawHash);
          if (!getIdsFromFile(targetFile, idCache).has(hash)) {
            issues.push(`${route}: broken internal anchor "${rawHref}"`);
          }
        }
      }
    }

    expect(issues).toEqual([]);
  });
});
