import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { buildLlmsIndex } from '../.vitepress/lib/llms.ts';
import { normalizeVitepressMarkdown } from '../.vitepress/lib/markdown-normalize.ts';
import { BROKEN_PLAYGROUND_SAMPLES } from '../src/data/examples.ts';
import {
  MITER_EXIT_CODES,
  MITER_INSTALL_TABS,
  MITER_PILLARS,
  MITER_PROFILES_TABLE,
  MITER_VERDICT_SAMPLE,
} from '../src/data/miter-install.ts';
import { formatRuleSeverity, MITER_SITE_DATA, toAnchorId } from '../src/data/site-data.ts';
import { applyPlaygroundFix, runPlaygroundStatic } from '../src/lib/playground-engine.ts';
import {
  buildSandboxSrcDoc,
  getRuleDocHref,
  injectSampleFault,
} from '../src/lib/playground-sandbox.ts';
import {
  getRuleIndexHeaders,
  renderRuleIndexMarkdown,
  renderRuleIndexRows,
  resolveProductVersion,
  resolveUpstreamCount,
} from '../src/lib/upstream-markdown.ts';

const SITE_DIR = path.resolve(import.meta.dirname, '..');
const SITE_DATA_DIR = path.join(SITE_DIR, 'src/data');
const REPO_ROOT = path.resolve(SITE_DIR, '../..');

interface RawCatalogRule {
  readonly id: string;
  readonly category: string;
  readonly layer: string;
  readonly severity: string;
  readonly profiles: readonly string[];
  readonly autofixable: boolean;
  readonly summary: string;
  readonly why: string;
  readonly implementAndFix: string;
  readonly doNot: string;
  readonly standards: readonly string[];
  readonly profileSeverities?: Readonly<Record<string, string>>;
}

function readCliPackageJson(): { name: string; version: string } {
  const raw = fs.readFileSync(path.join(REPO_ROOT, 'packages/cli/package.json'), 'utf8');
  return JSON.parse(raw) as { name: string; version: string };
}

function readCatalogRules(): RawCatalogRule[] {
  const raw = fs.readFileSync(path.join(REPO_ROOT, 'specs/dist/catalog.json'), 'utf8');
  const parsed = JSON.parse(raw) as { rules: RawCatalogRule[] };
  return parsed.rules;
}

function extractMcpToolsFromTs(source: string): Array<{ name: string; description: string }> {
  const pattern =
    /server\.registerTool\(\s*'([^']+)',\s*\{\s*description:\s*(?:'([^']+)'|"([^"]+)")/gs;
  const results: Array<{ name: string; description: string }> = [];

  for (const match of source.matchAll(pattern)) {
    const name = match[1];
    const description = match[2] ?? match[3];
    if (name !== undefined && description !== undefined) {
      results.push({ name, description });
    }
  }

  return results;
}

describe('MITER_SITE_DATA', () => {
  it('contains zero JSON snapshot files under apps/site/src/data', () => {
    const entries = fs.readdirSync(SITE_DATA_DIR, { recursive: true });
    const jsonFiles = entries.filter((entry) => String(entry).endsWith('.json'));
    expect(jsonFiles).toEqual([]);
  });

  it('matches cliVersion and packageName with packages/cli/package.json', () => {
    const cliPkg = readCliPackageJson();
    expect(MITER_SITE_DATA.cliVersion).toBe(cliPkg.version);
    expect(MITER_SITE_DATA.packageName).toBe('@judexlabs/miter');
    expect(resolveProductVersion('miter')).toBe(cliPkg.version);
  });

  it('loads all 20 rules matching specs/dist/catalog.json fields', () => {
    const catalogRules = readCatalogRules();
    expect(MITER_SITE_DATA.rules).toHaveLength(20);
    expect(MITER_SITE_DATA.rules).toHaveLength(catalogRules.length);

    for (const [index, expected] of catalogRules.entries()) {
      const actual = MITER_SITE_DATA.rules[index];
      expect(actual).toMatchObject({
        id: expected.id,
        category: expected.category,
        layer: expected.layer,
        severity: expected.severity,
        profiles: expected.profiles,
        autofixable: expected.autofixable,
        summary: expected.summary,
        why: expected.why,
        implementAndFix: expected.implementAndFix,
        doNot: expected.doNot,
        standards: expected.standards,
        ...(expected.profileSeverities ? { profileSeverities: expected.profileSeverities } : {}),
      });
    }

    const expectedAutofixIds = catalogRules.filter((r) => r.autofixable).map((r) => r.id);
    expect(expectedAutofixIds).toHaveLength(6);
    expect(MITER_SITE_DATA.autofixRuleIds).toEqual(expectedAutofixIds);
  });

  it('exposes the 7 CLI subcommands, 4 profiles, and verbatim 7 MCP tools', () => {
    expect(MITER_SITE_DATA.cliSubcommands).toEqual([
      'check',
      'fix',
      'inspect',
      'explain',
      'animate',
      'verify-motion',
      'mcp',
    ]);
    expect(MITER_SITE_DATA.profiles.map((p) => p.id)).toEqual([
      'icon',
      'illustration',
      'diagram',
      'standalone',
    ]);

    const toolsSource = fs.readFileSync(
      path.join(REPO_ROOT, 'packages/cli/src/mcp/tools.ts'),
      'utf8',
    );
    const expectedTools = extractMcpToolsFromTs(toolsSource);
    expect(expectedTools).toHaveLength(7);
    expect(MITER_SITE_DATA.mcpTools).toEqual(expectedTools);
  });
});

describe('upstream-markdown and miter-install data', () => {
  it('computes all 9 upstream metrics and builds deterministic rule index rows', () => {
    expect(resolveUpstreamCount('miter', 'rules')).toBe(20);
    expect(resolveUpstreamCount('miter', 'staticRules')).toBe(16);
    expect(resolveUpstreamCount('miter', 'renderedRules')).toBe(4);
    expect(resolveUpstreamCount('miter', 'coreRules')).toBe(10);
    expect(resolveUpstreamCount('miter', 'motionRules')).toBe(5);
    expect(resolveUpstreamCount('miter', 'diagramRules')).toBe(5);
    expect(resolveUpstreamCount('miter', 'autofixRules')).toBe(6);
    expect(resolveUpstreamCount('miter', 'mcpTools')).toBe(7);
    expect(resolveUpstreamCount('miter', 'profiles')).toBe(4);

    expect(toAnchorId('miter/core/require-viewbox')).toBe('mitercorerequire-viewbox');
    expect(toAnchorId('miter/diagram/viewbox-clipping')).toBe('miterdiagramviewbox-clipping');

    const enRows = renderRuleIndexRows('miter', 'en');
    const zhRows = renderRuleIndexRows('miter', 'zh-cn');
    expect(enRows).toHaveLength(20);
    expect(zhRows).toHaveLength(20);
    expect(enRows.find((row) => row.id === 'miter/core/require-viewbox')?.href).toBe(
      '/docs/rules/core#mitercorerequire-viewbox',
    );
    expect(zhRows.find((row) => row.id === 'miter/diagram/viewbox-clipping')?.href).toBe(
      '/zh-cn/docs/rules/diagram#miterdiagramviewbox-clipping',
    );
    expect(getRuleIndexHeaders('miter', 'en')).toEqual([
      'Rule ID',
      'Category',
      'Layer',
      'Severity',
      'Autofix',
    ]);
    expect(getRuleIndexHeaders('miter', 'zh-cn')).toEqual([
      '规则 ID',
      '分类',
      '层级',
      '级别',
      '自动修复',
    ]);
    expect(renderRuleIndexMarkdown('miter', 'en')).toContain(
      '[`miter/core/require-viewbox`](/docs/rules/core#mitercorerequire-viewbox)',
    );
  });

  it('exposes profileSeverities divergence explicitly', () => {
    const defsRule = MITER_SITE_DATA.rules.find((r) => r.id === 'miter/core/defs-id-collision');
    const filterRule = MITER_SITE_DATA.rules.find((r) => r.id === 'miter/core/expensive-filter');
    const colorRule = MITER_SITE_DATA.rules.find((r) => r.id === 'miter/core/no-hardcoded-color');
    const plainRule = MITER_SITE_DATA.rules.find((r) => r.id === 'miter/core/require-viewbox');

    expect(defsRule && formatRuleSeverity(defsRule)).toBe(
      'icon/ill/diag: error · standalone: warn',
    );
    expect(filterRule && formatRuleSeverity(filterRule)).toBe(
      'icon: error · ill/diag/standalone: warn',
    );
    expect(colorRule && formatRuleSeverity(colorRule)).toBe('icon/ill: error · diag: warn');
    expect(plainRule && formatRuleSeverity(plainRule)).toBe('error');
  });

  it('defines install tabs, profiles, pillars, exit codes, and compact verdict sample', () => {
    expect(MITER_INSTALL_TABS.map((tab) => tab.id)).toEqual([
      'antigravity',
      'claude-code',
      'codex',
      'npx',
      'local',
    ]);
    expect(MITER_PROFILES_TABLE.map((row) => row.profile)).toEqual([
      'icon',
      'illustration',
      'diagram',
      'standalone',
    ]);
    expect(MITER_PILLARS.map((pillar) => pillar.id)).toEqual([
      'dual-layer',
      'profiles',
      'safe-fix',
      'spec-mcp',
    ]);
    expect(MITER_EXIT_CODES.map((entry) => entry.code)).toEqual(['0', '1', '2']);

    const lines = MITER_VERDICT_SAMPLE.split('\n');
    const compactLineRe =
      /^[^\s:]+:\d+:\d+\s+(?:error|warn|info)\s+miter\/[a-z]+\/[a-z0-9-]+\s+\([^)]+\)\s+.+$/;
    expect(lines[0]).toMatch(compactLineRe);
    expect(lines[1]).toMatch(compactLineRe);
    expect(lines[2]).toBe('1 file(s), 2 error(s), 0 warning(s), 0 info(s)');

    const cliPkg = readCliPackageJson();
    const expanded = normalizeVitepressMarkdown(
      '<ProductVersion product="miter" /> · <UpstreamCount source="miter" metric="autofixRules" />',
    );
    expect(expanded).toBe(`${cliPkg.version} · 6`);
    const llms = buildLlmsIndex([
      { slug: '', title: 'Overview', description: 'Miter overview.', body: '' },
    ]);
    expect(llms).toContain('https://miter.judexlabs.com/icons');
    expect(llms).toContain('https://miter.judexlabs.com/examples');
    expect(llms).toContain('https://miter.judexlabs.com/playground');
  });
});

describe('playground-engine and playground-sandbox', () => {
  it('flags XSS-bearing SVGs and builds script-free sandbox srcDoc', () => {
    const xssSvg =
      '<svg viewBox="0 0 24 24" onload="window.__xss=1"><script>window.__xss=1</script></svg>';
    const result = runPlaygroundStatic(xssSvg, 'icon');
    expect(result.diagnostics.some((d) => d.ruleId === 'miter/core/no-unsafe-embed')).toBe(true);

    const srcDoc = buildSandboxSrcDoc({
      svg: xssSvg,
      mountMode: 'web',
      theme: 'light',
      reducedMotion: false,
      replayNonce: 1,
    });
    expect(srcDoc).toContain('<!doctype html>');
    expect(srcDoc).toContain('data-replay="1"');
  });

  it('returns MTR-PARSE-001 on malformed inputs and isolates standalone mode', () => {
    for (const input of ['', '<svg viewBox="0 0 100', '<div>nope</div>']) {
      const result = runPlaygroundStatic(input);
      expect(result.ok).toBe(false);
      expect(result.fatal?.code).toBe('MTR-PARSE-001');
      expect(result.autofixableCount).toBe(0);
    }

    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" data-miter-profile="standalone" role="img"><title>Test</title><rect width="100" height="100" fill="var(--foreground)"/></svg>';
    const standaloneResult = runPlaygroundStatic(svg, 'standalone');
    expect(standaloneResult.mountMode).toBe('standalone');
    expect(
      standaloneResult.diagnostics.some((d) => d.ruleId === 'miter/core/standalone-camo-safe'),
    ).toBe(true);

    const standaloneDoc = buildSandboxSrcDoc({
      svg,
      mountMode: 'standalone',
      theme: 'dark',
      reducedMotion: true,
      replayNonce: 2,
    });
    expect(standaloneDoc).not.toContain('--foreground:');
    expect(standaloneDoc).toContain('animation: none !important');
  });

  it('autofixes flawed samples, injects faults, and resolves rule doc anchors', () => {
    const brokenIcon = BROKEN_PLAYGROUND_SAMPLES.find((s) => s.slug === 'broken-icon');
    const brokenDiagram = BROKEN_PLAYGROUND_SAMPLES.find((s) => s.slug === 'broken-diagram');
    if (!brokenIcon || !brokenDiagram) {
      throw new Error('Missing expected broken playground samples');
    }

    const beforeIcon = runPlaygroundStatic(brokenIcon.svg, 'icon');
    const fixedIcon = applyPlaygroundFix(brokenIcon.svg, 'icon');
    expect(fixedIcon.changed).toBe(true);
    expect(fixedIcon.appliedRules).toContain('miter/core/require-viewbox');
    expect(fixedIcon.appliedRules).toContain('miter/motion/require-transform-box');
    expect(fixedIcon.appliedRules).toContain('miter/motion/require-reduced-motion');
    expect(runPlaygroundStatic(fixedIcon.source, 'icon').diagnostics.length).toBeLessThan(
      beforeIcon.diagnostics.length,
    );

    const fixedDiagram = applyPlaygroundFix(brokenDiagram.svg, 'diagram');
    expect(fixedDiagram.changed).toBe(true);
    expect(fixedDiagram.appliedRules).toContain('miter/core/coordinate-precision');
    expect(fixedDiagram.appliedRules).toContain('miter/diagram/non-scaling-stroke');

    const clean = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" data-miter-profile="illustration" role="img">
  <title>Clean</title>
  <rect x="0" y="0" width="100" height="100" fill="var(--card)" />
</svg>`;
    expect(runPlaygroundStatic(clean).diagnostics).toEqual([]);
    expect(
      runPlaygroundStatic(
        injectSampleFault(clean, 'remove-viewbox'),
        'illustration',
      ).diagnostics.some((d) => d.ruleId === 'miter/core/require-viewbox'),
    ).toBe(true);
    expect(
      runPlaygroundStatic(
        injectSampleFault(clean, 'hardcode-hex'),
        'illustration',
      ).diagnostics.some((d) => d.ruleId === 'miter/core/no-hardcoded-color'),
    ).toBe(true);
    expect(
      runPlaygroundStatic(
        injectSampleFault(clean, 'strip-reduced-motion'),
        'illustration',
      ).diagnostics.some((d) => d.ruleId === 'miter/motion/require-reduced-motion'),
    ).toBe(true);

    expect(getRuleDocHref('miter/diagram/text-bbox-overflow', 'zh-cn')).toBe(
      '/zh-cn/docs/rules/diagram#miterdiagramtext-bbox-overflow',
    );
    expect(getRuleDocHref('miter/core/require-viewbox', 'en')).toBe(
      '/docs/rules/core#mitercorerequire-viewbox',
    );
  });
});
