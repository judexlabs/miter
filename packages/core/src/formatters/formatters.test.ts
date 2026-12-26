import { describe, expect, it } from 'vite-plus/test';
import { getCatalogRule } from '../catalog.js';
import type { Diagnostic } from '../diagnostics.js';
import { formatCompact } from '../formatters/compact.js';
import { formatJson } from '../formatters/json.js';
import { formatSarif, type CombinedReport } from '../formatters/sarif.js';

function makeDiag(overrides: Partial<Diagnostic> & { ruleId: string }): Diagnostic {
  const meta = getCatalogRule(overrides.ruleId);
  return {
    ruleId: overrides.ruleId,
    category: meta?.category ?? 'core',
    layer: meta?.layer ?? 'static',
    severity: overrides.severity ?? meta?.severity ?? 'warn',
    autofixable: meta?.autofixable ?? false,
    file: overrides.file ?? 'assets/sample.svg',
    profile: overrides.profile ?? 'icon',
    profileSource: overrides.profileSource ?? 'flag',
    location: overrides.location ?? { line: 3, column: 5, selector: 'path' },
    summary: overrides.summary ?? 'Sample diagnostic summary.',
    evidence: overrides.evidence ?? { sample: true },
    why: meta?.why ?? 'Because.',
    fix: meta?.implementAndFix ?? 'Fix it.',
    doNot: meta?.doNot ?? 'Do not break it.',
  };
}

function buildSampleReport(): CombinedReport {
  return {
    verdicts: [
      {
        file: 'assets/sample.svg',
        profile: 'icon',
        profileSource: 'flag',
        diagnostics: [
          makeDiag({
            ruleId: 'miter/core/require-viewbox',
            severity: 'error',
            location: { line: 1, column: 1, selector: 'svg' },
            summary: 'Root <svg> is missing a viewBox attribute.',
          }),
          makeDiag({
            ruleId: 'miter/core/coordinate-precision',
            severity: 'warn',
            location: { line: 2, column: 3, selector: 'path' },
            summary: 'Path coordinates exceed 2 decimal places.',
          }),
          makeDiag({
            ruleId: 'miter/diagram/non-scaling-stroke',
            severity: 'info',
            location: { line: 4, column: 3, selector: 'line' },
            summary: 'Informational stroke note.',
          }),
        ],
        skipped: [
          {
            ruleId: 'miter/diagram/viewbox-clipping',
            layer: 'rendered',
            reason: 'CHROME_UNAVAILABLE',
            message: 'Chrome not found',
          },
        ],
      },
    ],
    fatal: [
      {
        code: 'MTR-PARSE-001',
        message: 'Unclosed tag <rect>',
        file: 'assets/broken.svg',
      },
    ],
    summary: {
      errors: 1,
      warnings: 1,
      infos: 1,
    },
  };
}

describe('formatters — compact, json, and sarif', () => {
  it('formatCompact includes locations, severities, ruleIds, skipped CHROME_UNAVAILABLE, fatal errors, and summary counts', () => {
    const out = formatCompact(buildSampleReport());
    expect(out).toContain('assets/sample.svg:1:1');
    expect(out).toContain('error');
    expect(out).toContain('miter/core/require-viewbox');
    expect(out).toContain('warn');
    expect(out).toContain('miter/core/coordinate-precision');
    expect(out).toContain('info');
    expect(out).toContain('CHROME_UNAVAILABLE');
    expect(out).toContain('MTR-PARSE-001');
    expect(out).toContain('assets/broken.svg');
    expect(out).toContain('1 error');
    expect(out).toContain('1 warning');
    expect(out).toContain('1 info');
  });

  it('formatJson emits schemaVersion: 1 JSON preserving verdicts, diagnostics, fatal, and summary', () => {
    const raw = formatJson(buildSampleReport());
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    expect(parsed['schemaVersion']).toBe(1);
    expect(parsed['summary']).toEqual({ errors: 1, warnings: 1, infos: 1 });
    expect(Array.isArray(parsed['verdicts'])).toBe(true);
    expect(Array.isArray(parsed['fatal'])).toBe(true);
    const verdicts = parsed['verdicts'] as Array<{ diagnostics: Diagnostic[] }>;
    expect(verdicts[0]?.diagnostics).toHaveLength(3);
    expect(verdicts[0]?.diagnostics[0]?.ruleId).toBe('miter/core/require-viewbox');
  });

  it('formatSarif emits valid SARIF 2.1.0 with $schema, driver rules, and mapped levels error | warning | note', () => {
    const raw = formatSarif(buildSampleReport());
    const sarif = JSON.parse(raw) as {
      $schema: string;
      version: string;
      runs: Array<{
        tool: {
          driver: {
            name: string;
            rules: Array<{
              id: string;
              shortDescription: { text: string };
              defaultConfiguration: { level: string };
            }>;
          };
        };
        results: Array<{
          ruleId: string;
          ruleIndex: number;
          level: string;
          message: { text: string };
          locations: Array<{
            physicalLocation: {
              artifactLocation: { uri: string };
              region: { startLine: number; startColumn: number };
            };
          }>;
        }>;
      }>;
    };

    expect(sarif.version).toBe('2.1.0');
    expect(sarif.$schema).toContain('sarif-2.1.0');
    expect(sarif.runs).toHaveLength(1);

    const run = sarif.runs[0];
    expect(run?.tool.driver.name).toBe('miter');
    expect(run?.tool.driver.rules.length).toBeGreaterThanOrEqual(20);

    const results = run?.results ?? [];
    const byRule = new Map(results.map((r) => [r.ruleId, r]));

    expect(byRule.get('miter/core/require-viewbox')?.level).toBe('error');
    expect(byRule.get('miter/core/coordinate-precision')?.level).toBe('warning');
    expect(byRule.get('miter/diagram/non-scaling-stroke')?.level).toBe('note');
    expect(byRule.get('MTR-PARSE-001')?.level).toBe('error');

    const viewBoxResult = byRule.get('miter/core/require-viewbox');
    expect(viewBoxResult?.locations[0]?.physicalLocation.artifactLocation.uri).toBe(
      'assets/sample.svg',
    );
    expect(viewBoxResult?.locations[0]?.physicalLocation.region).toEqual({
      startLine: 1,
      startColumn: 1,
    });
    expect(run?.tool.driver.rules[viewBoxResult?.ruleIndex ?? -1]?.id).toBe(
      'miter/core/require-viewbox',
    );
  });
});
