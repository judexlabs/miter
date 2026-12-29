import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vite-plus/test';
import { slugifyHeading } from '../.vitepress/lib/heading-slug.ts';
import { buildTransformHead } from '../.vitepress/lib/head.ts';
import { emitStaticEndpoints } from '../.vitepress/lib/llms.ts';
import { normalizeVitepressMarkdown } from '../.vitepress/lib/markdown-normalize.ts';
import { tokenizeCjkAndLatin } from '../.vitepress/lib/search-tokenize.ts';
import { buildSitemapXml } from '../.vitepress/lib/sitemap.ts';
import { ALL_DOC_SLUGS } from '../src/config/docs.ts';
import { MITER_SITE_DATA } from '../src/data/site-data.ts';
import { renderRuleIndexRows } from '../src/lib/upstream-markdown.ts';

const SITE_URL = 'https://miter.judexlabs.com';
const OG_IMAGE_ALT =
  'Miter — Precision SVG & motion geometry linter, Chrome getBBox() inspector, and stdio MCP server';
const SITE_DIR = path.resolve(import.meta.dirname, '..');
const CUSTOM_CSS_PATH = path.resolve(SITE_DIR, '.vitepress/theme/custom.css');

type HeadEntry = readonly [string, Record<string, string>, string?];

function findMeta(head: readonly HeadEntry[], key: 'name' | 'property', value: string) {
  return head.find(([tag, attrs]) => tag === 'meta' && attrs[key] === value)?.[1]?.['content'];
}

function findLinks(head: readonly HeadEntry[], rel: string) {
  return head.filter(([tag, attrs]) => tag === 'link' && attrs['rel'] === rel).map(([, a]) => a);
}

function stripFencedCodeBlocks(markdown: string): string {
  const out: string[] = [];
  let fence: { char: '`' | '~'; len: number } | null = null;
  for (const line of markdown.split('\n')) {
    if (fence === null) {
      const m = line.match(/^[ \t]*(`{3,}|~{3,})(.*)$/);
      if (m !== null && !((m[2] ?? '').includes('`') && (m[1] ?? '').startsWith('`'))) {
        fence = { char: (m[1] ?? '')[0] as '`' | '~', len: (m[1] ?? '').length };
        continue;
      }
      out.push(line);
      continue;
    }
    if (new RegExp(`^[ \\t]*${fence.char}{${fence.len},}[ \\t]*$`).test(line)) fence = null;
  }
  return out.join('\n');
}

function extractCssBlock(css: string, selectorRe: RegExp): string {
  const match = selectorRe.exec(css);
  if (match === null || match.index === undefined) return '';
  const openBrace = css.indexOf('{', match.index);
  if (openBrace === -1) return '';
  let depth = 1;
  for (let i = openBrace + 1; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    else if (css[i] === '}') depth -= 1;
    if (depth === 0) return css.slice(openBrace + 1, i);
  }
  return '';
}

function walkMarkdownFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkMarkdownFiles(full));
    else if (entry.isFile() && entry.name.endsWith('.md')) results.push(full);
  }
  return results.toSorted();
}

function extractHeadingSlugs(markdown: string): Set<string> {
  const slugs = new Set<string>();
  for (const line of stripFencedCodeBlocks(markdown).split('\n')) {
    const match = line.match(/^#{1,6}\s+(.+?)\s*$/);
    if (!match) continue;
    const raw = (match[1] ?? '').replace(/`([^`]*)`/g, '$1');
    const customId = raw.match(/\{#([^}\s]+)\}\s*$/);
    if (customId?.[1]) {
      slugs.add(customId[1]);
      continue;
    }
    slugs.add(slugifyHeading(raw));
  }
  return slugs;
}

function routePathToMarkdownFile(routePath: string): string {
  const rel = routePath.replace(/^\/+/, '').replace(/\/+$/, '');
  const direct = path.join(SITE_DIR, `${rel}.md`);
  if (fs.existsSync(direct)) return direct;
  return path.join(SITE_DIR, rel, 'index.md');
}

function writeFixtureDoc(siteRoot: string, slug: string, body: string): void {
  const relPath = slug === '' ? 'index.md' : slug === 'rules' ? 'rules/index.md' : `${slug}.md`;
  const target = path.join(siteRoot, 'docs', relPath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(
    target,
    `---\ntitle: "Doc ${slug || 'index'}"\ndescription: "Description for ${slug || 'index'}."\n---\n\n${body}\n`,
    'utf8',
  );
}

describe('tokenizeCjkAndLatin', () => {
  it('emits CJK unigrams and bigrams plus lowercased ASCII tokens', () => {
    const tokens = tokenizeCjkAndLatin('几何校验 miter_check 20');
    for (const expected of ['几何', '几', '何', '校验', '校', '验', 'miter', 'check', '20']) {
      expect(tokens).toContain(expected);
    }
  });

  it('ignores punctuation and handles empty input', () => {
    expect(tokenizeCjkAndLatin('')).toEqual([]);
    expect(tokenizeCjkAndLatin('  — ，。（） ')).toEqual([]);
    expect(tokenizeCjkAndLatin('校')).toEqual(['校']);
  });

  it('remains self-contained after VitePress function serialization', () => {
    const input = '动效图标 miter_verify_motion 7';
    const deserialized = runInNewContext(`(${tokenizeCjkAndLatin.toString()})`) as (
      value: string,
    ) => string[];
    expect(deserialized(input)).toEqual(tokenizeCjkAndLatin(input));
  });
});

describe('buildTransformHead', () => {
  it('emits slashless canonical, hreflang alternates, og:image, and Organization JSON-LD', () => {
    const head = buildTransformHead(
      {
        relativePath: 'docs/rules/core.md',
        title: 'Core Rules (10)',
        description: 'Reference for all 10 static Miter core rules.',
      },
      SITE_URL,
      OG_IMAGE_ALT,
    );

    expect(findMeta(head, 'name', 'robots')).toBeUndefined();
    expect(findMeta(head, 'property', 'og:locale')).toBe('en_US');
    expect(findMeta(head, 'property', 'og:url')).toBe(
      'https://miter.judexlabs.com/docs/rules/core',
    );
    expect(findMeta(head, 'property', 'og:image')).toBe('https://miter.judexlabs.com/og-image.png');
    expect(findMeta(head, 'property', 'og:image:alt')).toBe(OG_IMAGE_ALT);
    expect(findLinks(head, 'canonical')).toEqual([
      { rel: 'canonical', href: 'https://miter.judexlabs.com/docs/rules/core' },
    ]);
    expect(findLinks(head, 'alternate')).toEqual([
      { rel: 'alternate', hreflang: 'en', href: 'https://miter.judexlabs.com/docs/rules/core' },
      {
        rel: 'alternate',
        hreflang: 'zh-Hans',
        href: 'https://miter.judexlabs.com/zh-cn/docs/rules/core',
      },
      {
        rel: 'alternate',
        hreflang: 'x-default',
        href: 'https://miter.judexlabs.com/docs/rules/core',
      },
    ]);
    const org = head
      .filter(([t, a]) => t === 'script' && a['type'] === 'application/ld+json')
      .map(([, , c]) => JSON.parse(c ?? '{}') as Record<string, unknown>)
      .find((entry) => entry['@type'] === 'Organization');
    expect(org).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'Judex Labs',
      url: 'https://judexlabs.com',
      logo: 'https://miter.judexlabs.com/icon-512.png',
    });
  });

  it('emits slashless zh-cn canonical and alternates for zh-cn/docs/index.md', () => {
    const head = buildTransformHead(
      { relativePath: 'zh-cn/docs/index.md', title: 'Miter 概览', description: 'Miter 文档。' },
      SITE_URL,
      OG_IMAGE_ALT,
    );
    expect(findMeta(head, 'property', 'og:locale')).toBe('zh_CN');
    expect(findMeta(head, 'property', 'og:url')).toBe('https://miter.judexlabs.com/zh-cn/docs');
    expect(findLinks(head, 'canonical')).toEqual([
      { rel: 'canonical', href: 'https://miter.judexlabs.com/zh-cn/docs' },
    ]);
  });

  it('emits noindex with zero canonical or alternate links for 404.md', () => {
    const head = buildTransformHead(
      { relativePath: '404.md', title: '404 — Page Not Found', description: 'Not found.' },
      SITE_URL,
      OG_IMAGE_ALT,
    );
    expect(findMeta(head, 'name', 'robots')).toBe('noindex');
    expect(findMeta(head, 'property', 'og:url')).toBeUndefined();
    expect(findLinks(head, 'canonical')).toEqual([]);
    expect(findLinks(head, 'alternate')).toEqual([]);
  });
});

describe('normalizeVitepressMarkdown and static endpoints', () => {
  it('lowers containers and Vue tags across all 20 rules while preserving fenced code blocks', () => {
    const input = [
      '::: warning Safe default',
      'Body inside warning.',
      ':::',
      '',
      '::: info',
      'Untitled note.',
      ':::',
      '',
      '::: tip Local checkout',
      '- Step A',
      '- Step B',
      ':::',
      '',
      '::: danger Forbidden',
      'Never embed scripts.',
      ':::',
      '',
      '::: code-group',
      '```sh [npm]',
      'npx -y @judexlabs/miter mcp',
      '```',
      '```md [example]',
      '::: warning Inside fence',
      'Keep verbatim',
      ':::',
      '<ProductVersion product="miter" />',
      '```',
      ':::',
      '',
      'CLI <ProductVersion product="miter" />: <UpstreamCount source="miter" metric="rules" /> rules (<UpstreamCount source="miter" metric="staticRules" /> static, <UpstreamCount source="miter" metric="renderedRules" /> rendered, <UpstreamCount source="miter" metric="coreRules" /> core, <UpstreamCount source="miter" metric="motionRules" /> motion, <UpstreamCount source="miter" metric="diagramRules" /> diagram), <UpstreamCount source="miter" metric="autofixRules" /> autofixes, <UpstreamCount source="miter" metric="profiles" /> profiles, <UpstreamCount source="miter" metric="mcpTools" /> MCP tools.',
      '',
      '<DocsBadge text="autofixable" variant="tip" />',
      '',
      '<DocsCardGrid><DocsCard title="Rules" icon="warning" href="/docs/rules">All rules.</DocsCard></DocsCardGrid>',
      '',
      '<DocsSteps>',
      '1. Install.',
      '2. Run check.',
      '</DocsSteps>',
      '',
      '<DocsTabs :items=\'[{"value":"cli","label":"CLI"},{"value":"mcp","label":"MCP"}]\'>',
      '<DocsTabItem value="cli">Run `miter check`.</DocsTabItem>',
      '<DocsTabItem value="mcp">Call `miter_check`.</DocsTabItem>',
      '</DocsTabs>',
      '',
      '<RuleIndexTable source="miter" locale="en" />',
    ].join('\n');

    const output = normalizeVitepressMarkdown(input);
    const outsideFences = stripFencedCodeBlocks(output);

    expect(output).toContain('> **Safe default:** Body inside warning.');
    expect(output).toContain('> **Note:** Untitled note.');
    expect(output).toContain('> **Local checkout:**\n> - Step A\n> - Step B');
    expect(output).toContain('> **Forbidden:** Never embed scripts.');
    expect(output).toContain('::: warning Inside fence\nKeep verbatim\n:::');
    expect(output).toContain('<ProductVersion product="miter" />');
    expect(outsideFences).toContain(`CLI ${MITER_SITE_DATA.cliVersion}: 20 rules`);
    expect(outsideFences).toContain(
      '(16 static, 4 rendered, 10 core, 5 motion, 5 diagram), 6 autofixes, 4 profiles, 7 MCP tools.',
    );
    expect(outsideFences).toContain('`autofixable`');
    expect(outsideFences).toContain('### [Rules](/docs/rules)');
    expect(outsideFences).toContain('### CLI');
    expect(outsideFences).toContain('### MCP');
    expect(MITER_SITE_DATA.rules).toHaveLength(20);
    for (const rule of MITER_SITE_DATA.rules) {
      expect(outsideFences).toContain(`\`${rule.id}\``);
    }
    expect(outsideFences).not.toMatch(/^:::/m);
    expect(outsideFences).not.toMatch(
      /<\/?(?:Docs[A-Za-z]+|ProductVersion|UpstreamCount|RuleIndexTable)\b/,
    );
  });

  it('expands zh-cn RuleIndexTable with localized headers and links', () => {
    const output = normalizeVitepressMarkdown('<RuleIndexTable source="miter" locale="zh-cn" />');
    expect(output).toContain('| 规则 ID | 分类 | 层级 | 级别 | 自动修复 |');
    expect(output).toContain('(/zh-cn/docs/rules/core#');
    expect(output).toContain('(/zh-cn/docs/rules/diagram#');
  });

  it('covers all 20 rules and all 7 MCP tools in llms-full.txt and emits 34 sitemap URLs', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'miter-vp-endpoints-'));
    try {
      const siteRoot = path.join(tmpDir, 'site');
      const distDir = path.join(tmpDir, 'dist');
      for (const slug of ALL_DOC_SLUGS) {
        if (slug === 'rules') {
          writeFixtureDoc(
            siteRoot,
            slug,
            '::: warning Rule notes\nRead carefully.\n:::\n\n<RuleIndexTable source="miter" locale="en" />',
          );
        } else if (slug === 'mcp-and-skills') {
          writeFixtureDoc(
            siteRoot,
            slug,
            MITER_SITE_DATA.mcpTools.map((t) => `- \`${t.name}\`: ${t.description}`).join('\n'),
          );
        } else {
          writeFixtureDoc(siteRoot, slug, 'Miter <ProductVersion product="miter" /> doc.');
        }
      }

      await emitStaticEndpoints(distDir, siteRoot);
      const llms = fs.readFileSync(path.join(distDir, 'llms.txt'), 'utf8');
      const llmsFull = fs.readFileSync(path.join(distDir, 'llms-full.txt'), 'utf8');
      const sitemap = fs.readFileSync(path.join(distDir, 'sitemap.xml'), 'utf8');

      expect(llms).toContain('https://miter.judexlabs.com/llms-full.txt');
      expect(llms).toContain('https://miter.judexlabs.com/icons');
      expect(llms).toContain('https://miter.judexlabs.com/examples');
      expect(llms).toContain('https://miter.judexlabs.com/playground');
      expect(llmsFull).toContain('> **Rule notes:** Read carefully.');
      expect(llmsFull).toContain(MITER_SITE_DATA.cliVersion);

      for (const rule of MITER_SITE_DATA.rules) expect(llmsFull).toContain(rule.id);
      expect(MITER_SITE_DATA.mcpTools).toHaveLength(7);
      for (const tool of MITER_SITE_DATA.mcpTools) expect(llmsFull).toContain(tool.name);

      const outsideFences = stripFencedCodeBlocks(llmsFull);
      expect(outsideFences).not.toMatch(/^:::/m);
      expect(outsideFences).not.toMatch(
        /<\/?(?:Docs[A-Za-z]+|ProductVersion|UpstreamCount|RuleIndexTable)\b/,
      );

      expect(buildSitemapXml()).toBe(sitemap);
      const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1] ?? '');
      expect(locs).toHaveLength(34);
      expect(
        locs.filter((loc) => loc !== 'https://miter.judexlabs.com/' && loc.endsWith('/')),
      ).toEqual([]);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('custom.css utilities-only Tailwind v4 and theme components', () => {
  it('uses utilities-only Tailwind v4 with zero Preflight and zero unlayered element resets', () => {
    const css = fs.readFileSync(CUSTOM_CSS_PATH, 'utf8');
    expect(css).toMatch(/@import\s+['"]tailwindcss\/theme\.css['"]\s+layer\(theme\);/);
    expect(css).toMatch(/@import\s+['"]tailwindcss\/utilities\.css['"]\s+layer\(utilities\);/);
    expect(css).toMatch(/@source\s+['"]\.\/components['"];/);
    expect(css).not.toMatch(/@import\s+['"]tailwindcss['"]/);
    expect(css).not.toContain('preflight.css');
    expect(css).not.toMatch(/^\s*(?:h3|h4|p|button|a|pre)\s*(?:,\s*[a-z0-9]+\s*)*\{/m);

    for (const token of [
      '--color-background:',
      '--color-foreground:',
      '--color-muted:',
      '--color-muted-foreground:',
      '--color-card:',
      '--color-card-foreground:',
      '--color-border:',
      '--color-popover:',
    ]) {
      expect(css).toContain(token);
    }
  });

  it('uses neutral OKLCH tokens, block-scoped important overrides, darkened light badges, and reduced motion', () => {
    const css = fs.readFileSync(CUSTOM_CSS_PATH, 'utf8');
    const rootBlock = extractCssBlock(css, /:root\s*\{/);
    const darkBlock = extractCssBlock(css, /\.dark\s*\{/);

    expect(css).toContain("@import '@fontsource-variable/inter';");
    expect(css).toContain("@import '@fontsource-variable/jetbrains-mono';");
    expect(rootBlock).toMatch(/--vp-c-brand-1:\s*oklch\(/);
    expect(darkBlock).toMatch(/--vp-c-brand-1:\s*oklch\(/);
    expect(rootBlock).toMatch(/--vp-c-important-1:\s*var\(--vp-c-text-1\)/);
    expect(darkBlock).toMatch(/--vp-c-important-1:\s*var\(--vp-c-text-1\)/);
    expect(rootBlock).toContain('--vp-custom-block-important-border:');
    expect(rootBlock).toContain('--judex-success: oklch(0.46');
    expect(rootBlock).toContain('--judex-warning: oklch(0.47');
    expect(rootBlock).toContain('--judex-danger: oklch(0.48');
    expect(css).not.toMatch(
      /#3451b2|#646cff|#3a5ccc|#5672cd|#a8b1ff|#5c73e7|#3e63dd|#6f42c1|#7e4cc9|#8e5cd9|#c8abfa|#a879e6/i,
    );
    expect(css).toContain('overflow-x: clip');
    expect(css).toContain('prefers-reduced-motion');
    expect(css).not.toMatch(/transition\s*:\s*all\b/i);
    expect(css).not.toMatch(/\btransition-all\b/);
  });

  it('mounts EcosystemSwitcher for miter and wires DocsTabs ARIA and focus transfer', () => {
    const layout = fs.readFileSync(path.resolve(SITE_DIR, '.vitepress/theme/Layout.vue'), 'utf8');
    const switcher = fs.readFileSync(
      path.resolve(SITE_DIR, '.vitepress/theme/components/EcosystemSwitcher.vue'),
      'utf8',
    );
    const tabs = fs.readFileSync(
      path.resolve(SITE_DIR, '.vitepress/theme/components/DocsTabs.vue'),
      'utf8',
    );
    const tabItem = fs.readFileSync(
      path.resolve(SITE_DIR, '.vitepress/theme/components/DocsTabItem.vue'),
      'utf8',
    );
    const css = fs.readFileSync(CUSTOM_CSS_PATH, 'utf8');

    expect(layout).toContain('#nav-bar-content-before');
    expect(layout).toContain('current-product-id="miter"');
    expect(switcher).toContain('aria-haspopup="dialog"');
    expect(switcher).toContain(':aria-controls=');
    expect(switcher).toContain('onDocumentFocusIn');
    expect(switcher).toMatch(/await nextTick\(\);\s*if \(!isOpen\.value\) return;/);
    expect(css).toMatch(/\.judex-switcher-panel\s*\{[\s\S]*max-height:/);
    expect(css).toMatch(/\.judex-switcher-panel\s*\{[\s\S]*overflow-y:\s*auto/);
    expect(tabs).toContain('useId()');
    expect(tabs).toContain(':aria-controls=');
    expect(tabs).toContain('?.focus()');
    expect(tabs).toContain('collectSlotTabOptions');
    expect(tabItem).toContain(':aria-labelledby=');
  });
});

describe('converted bilingual docs corpus and home pages', () => {
  it('contains 26 converted docs with zero legacy MDX tags and all 40 RuleIndexTable anchors resolving', () => {
    const enFiles = walkMarkdownFiles(path.join(SITE_DIR, 'docs'));
    const zhFiles = walkMarkdownFiles(path.join(SITE_DIR, 'zh-cn/docs'));
    expect(enFiles).toHaveLength(13);
    expect(zhFiles).toHaveLength(13);

    const legacyTagRe = /<\/?(?:Aside|Badge|Card|CardGrid|Steps|Tabs|TabItem)\b/;
    const violations: string[] = [];

    for (const file of [...enFiles, ...zhFiles]) {
      const rel = path.relative(SITE_DIR, file);
      const raw = fs.readFileSync(file, 'utf8');
      const outsideFences = stripFencedCodeBlocks(raw);
      if (legacyTagRe.test(outsideFences)) {
        violations.push(`${rel}: contains legacy MDX component tag`);
      }
      for (const m of outsideFences.matchAll(/\[[^\]]*\]\(([^)#]*)#([^)\s]+)\)/g)) {
        const targetPath = m[1] ?? '';
        const anchor = decodeURIComponent(m[2] ?? '');
        const resolvedFile = targetPath === '' ? file : routePathToMarkdownFile(targetPath);
        if (!fs.existsSync(resolvedFile)) {
          violations.push(`${rel}: missing anchor target file "${targetPath}"`);
          continue;
        }
        const headings = extractHeadingSlugs(fs.readFileSync(resolvedFile, 'utf8'));
        if (!headings.has(anchor)) {
          violations.push(`${rel}: broken anchor "${targetPath}#${anchor}"`);
        }
      }
    }

    for (const locale of ['en', 'zh-cn'] as const) {
      const rows = renderRuleIndexRows('miter', locale);
      expect(rows).toHaveLength(20);
      for (const row of rows) {
        const [routePath = '', anchor = ''] = row.href.split('#');
        const targetFile = routePathToMarkdownFile(routePath);
        const headings = extractHeadingSlugs(fs.readFileSync(targetFile, 'utf8'));
        if (!headings.has(anchor)) {
          violations.push(`RuleIndexTable(${locale}): broken anchor "${row.href}"`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it('authors bilingual layout: home pages with install code-group, 4 profiles, and showcase CTAs', () => {
    for (const [rel, prefix] of [
      ['index.md', ''],
      ['zh-cn/index.md', '/zh-cn'],
    ] as const) {
      const content = fs.readFileSync(path.join(SITE_DIR, rel), 'utf8');
      expect(content).toContain('layout: home');
      expect(content).toContain('::: code-group');
      for (const profile of ['`icon`', '`illustration`', '`diagram`', '`standalone`']) {
        expect(content).toContain(profile);
      }
      expect(content).toContain(`${prefix}/icons`);
      expect(content).toContain(`${prefix}/examples`);
      expect(content).toContain(`${prefix}/playground`);
      expect(content).not.toContain('assets/diagrams/pipeline.svg');
      expect(content).not.toContain('5-tool');
      expect(content).not.toContain('5 个 MCP 工具');
    }
    expect(fs.existsSync(path.join(SITE_DIR, '404.md'))).toBe(true);
  });
});
