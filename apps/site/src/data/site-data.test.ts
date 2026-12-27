import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { MITER_DICTIONARY } from '../i18n/dictionaries/miter.ts';
import { buildLlmsIndex } from '../lib/llms.ts';
import { normalizeMdxToMarkdown } from '../lib/mdx-markdown.ts';
import { buildMiterSoftwareApplicationJsonLd } from '../lib/product-jsonld.ts';
import {
  getRuleIndexHeaders,
  renderRuleIndexMarkdown,
  renderRuleIndexRows,
  resolveProductVersion,
  resolveUpstreamCount,
} from '../lib/upstream-markdown.ts';
import {
  MITER_EXIT_CODES,
  MITER_INSTALL_TABS,
  MITER_PILLARS,
  MITER_PROFILES_TABLE,
  MITER_VERDICT_SAMPLE,
} from './miter-install.ts';
import { formatRuleSeverity, MITER_SITE_DATA, toAnchorId } from './site-data.ts';

const SITE_DATA_DIR = import.meta.dirname;
const REPO_ROOT = path.resolve(SITE_DATA_DIR, '../../../..');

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

describe('upstream-markdown helpers', () => {
  it('computes all 9 upstream metrics from MITER_SITE_DATA', () => {
    expect(resolveUpstreamCount('miter', 'rules')).toBe(20);
    expect(resolveUpstreamCount('miter', 'staticRules')).toBe(16);
    expect(resolveUpstreamCount('miter', 'renderedRules')).toBe(4);
    expect(resolveUpstreamCount('miter', 'coreRules')).toBe(10);
    expect(resolveUpstreamCount('miter', 'motionRules')).toBe(5);
    expect(resolveUpstreamCount('miter', 'diagramRules')).toBe(5);
    expect(resolveUpstreamCount('miter', 'autofixRules')).toBe(6);
    expect(resolveUpstreamCount('miter', 'mcpTools')).toBe(7);
    expect(resolveUpstreamCount('miter', 'profiles')).toBe(4);
  });

  it('builds deterministic anchor IDs and locale-prefixed rule index rows', () => {
    expect(toAnchorId('miter/core/require-viewbox')).toBe('mitercorerequire-viewbox');
    expect(toAnchorId('miter/diagram/viewbox-clipping')).toBe('miterdiagramviewbox-clipping');

    const enRows = renderRuleIndexRows('miter', 'en');
    const zhRows = renderRuleIndexRows('miter', 'zh-cn');
    expect(enRows).toHaveLength(20);
    expect(zhRows).toHaveLength(20);

    const viewboxRow = enRows.find((row) => row.id === 'miter/core/require-viewbox');
    expect(viewboxRow?.href).toBe('/docs/rules/core#mitercorerequire-viewbox');

    const clippingZhRow = zhRows.find((row) => row.id === 'miter/diagram/viewbox-clipping');
    expect(clippingZhRow?.href).toBe('/zh-cn/docs/rules/diagram#miterdiagramviewbox-clipping');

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

    const markdown = renderRuleIndexMarkdown('miter', 'en');
    expect(markdown).toContain('| Rule ID | Category | Layer | Severity | Autofix |');
    expect(markdown).toContain(
      '[`miter/core/require-viewbox`](/docs/rules/core#mitercorerequire-viewbox)',
    );
  });

  it('exposes profileSeverities divergence explicitly instead of hiding downgrades', () => {
    const defsRule = MITER_SITE_DATA.rules.find((r) => r.id === 'miter/core/defs-id-collision');
    const filterRule = MITER_SITE_DATA.rules.find((r) => r.id === 'miter/core/expensive-filter');
    const colorRule = MITER_SITE_DATA.rules.find((r) => r.id === 'miter/core/no-hardcoded-color');
    const plainRule = MITER_SITE_DATA.rules.find((r) => r.id === 'miter/core/require-viewbox');

    expect(defsRule).toBeDefined();
    expect(filterRule).toBeDefined();
    expect(colorRule).toBeDefined();
    expect(plainRule).toBeDefined();

    const defsLabel = defsRule ? formatRuleSeverity(defsRule) : '';
    expect(defsLabel).toContain('error');
    expect(defsLabel).toContain('standalone');
    expect(defsLabel).toContain('warn');
    expect(defsLabel).toBe('icon/ill/diag: error · standalone: warn');

    expect(filterRule && formatRuleSeverity(filterRule)).toBe(
      'icon: error · ill/diag/standalone: warn',
    );
    expect(colorRule && formatRuleSeverity(colorRule)).toBe('icon/ill: error · diag: warn');
    expect(plainRule && formatRuleSeverity(plainRule)).toBe('error');

    const row = renderRuleIndexRows('miter', 'en').find(
      (entry) => entry.id === 'miter/core/defs-id-collision',
    );
    expect(row?.severityLabel).toBe('icon/ill/diag: error · standalone: warn');
  });
});

describe('miter-install data', () => {
  it('defines 5 install tabs with local tab pointing to packages/cli/dist/cli.js', () => {
    expect(MITER_INSTALL_TABS.map((tab) => tab.id)).toEqual([
      'antigravity',
      'claude-code',
      'codex',
      'npx',
      'local',
    ]);
    const localTab = MITER_INSTALL_TABS.find((tab) => tab.id === 'local');
    expect(localTab?.secondaryCommand).toContain('packages/cli/dist/cli.js');
  });

  it('defines 4 profiles, 4 pillars, and 3 exit codes', () => {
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
  });

  it('provides localized en and zh-cn prose for all 4 scenario profiles in MITER_DICTIONARY', () => {
    const profileIds = ['icon', 'illustration', 'diagram', 'standalone'] as const;
    const enProfiles = MITER_DICTIONARY.en.capabilities.profiles;
    const zhProfiles = MITER_DICTIONARY['zh-cn'].capabilities.profiles;

    expect(Object.keys(enProfiles)).toEqual(profileIds);
    expect(Object.keys(zhProfiles)).toEqual(profileIds);

    for (const row of MITER_PROFILES_TABLE) {
      const enEntry = enProfiles[row.profile];
      const zhEntry = zhProfiles[row.profile];

      expect(enEntry).toEqual({
        useCase: row.useCase,
        colorPolicy: row.colorPolicy,
        renderedChecks: row.renderedChecks,
      });
      expect(zhEntry.useCase.trim().length).toBeGreaterThan(0);
      expect(zhEntry.colorPolicy.trim().length).toBeGreaterThan(0);
      expect(zhEntry.renderedChecks.trim().length).toBeGreaterThan(0);
      expect(zhEntry.useCase).not.toBe(enEntry.useCase);
      expect(zhEntry.colorPolicy).not.toBe(enEntry.colorPolicy);
    }

    expect(zhProfiles.diagram.renderedChecks).not.toBe(enProfiles.diagram.renderedChecks);
    expect(zhProfiles.diagram.renderedChecks).toContain('全部 4 项');
  });

  it('matches formatCompact grammar and includes verbatim miter explain output', () => {
    const lines = MITER_VERDICT_SAMPLE.split('\n');
    const compactLineRe =
      /^[^\s:]+:\d+:\d+\s+(?:error|warn|info)\s+miter\/[a-z]+\/[a-z0-9-]+\s+\([^)]+\)\s+.+$/;
    expect(lines[0]).toMatch(compactLineRe);
    expect(lines[0]).toContain('miter/motion/require-transform-box');
    expect(lines[1]).toMatch(compactLineRe);
    expect(lines[1]).toContain('miter/diagram/text-bbox-overflow');
    expect(lines[2]).toBe('1 file(s), 2 error(s), 0 warning(s), 0 info(s)');

    const textOverflowRule = readCatalogRules().find(
      (r) => r.id === 'miter/diagram/text-bbox-overflow',
    );
    if (!textOverflowRule) {
      throw new Error('Expected miter/diagram/text-bbox-overflow in specs/dist/catalog.json');
    }
    expect(MITER_VERDICT_SAMPLE).toContain('miter explain miter/diagram/text-bbox-overflow');
    expect(MITER_VERDICT_SAMPLE).toContain(`## Summary\n${textOverflowRule.summary}`);
    expect(MITER_VERDICT_SAMPLE).toContain(`## Why\n${textOverflowRule.why}`);
    expect(MITER_VERDICT_SAMPLE).toContain(
      `## Implement & Fix\n${textOverflowRule.implementAndFix}`,
    );
    expect(MITER_VERDICT_SAMPLE).toContain(`## Do NOT\n${textOverflowRule.doNot}`);
  });
});

describe('mdx-markdown, jsonld, and llms helpers', () => {
  it('expands Miter MDX tokens and emits SoftwareApplication JSON-LD and llms index', () => {
    const cliPkg = readCliPackageJson();
    const expanded = normalizeMdxToMarkdown(
      '<ProductVersion product="miter" /> · <UpstreamCount source="miter" metric="autofixRules" />\n\n<RuleIndexTable source="miter" locale="en" />',
    );
    expect(expanded).toContain(`${cliPkg.version} · 6`);
    expect(expanded).toContain('| Rule ID | Category | Layer | Severity | Autofix |');

    const jsonLd = buildMiterSoftwareApplicationJsonLd('en');
    expect(jsonLd).toMatchObject({
      '@type': 'SoftwareApplication',
      name: 'Miter',
      softwareVersion: cliPkg.version,
      url: 'https://miter.judexlabs.com/',
      license: 'https://opensource.org/licenses/MIT',
    });

    const llms = buildLlmsIndex([
      { slug: '', title: 'Overview', description: 'Miter overview.', body: '' },
    ]);
    expect(llms).toContain('# Miter');
    expect(llms).toContain('https://remand.judexlabs.com');
    expect(llms).toContain('https://inquest.judexlabs.com');
    expect(llms).toContain('https://docket.judexlabs.com');
    expect(llms).toContain('https://rubric.judexlabs.com');
    expect(llms).toContain('https://miter.judexlabs.com/docs');
  });
});
