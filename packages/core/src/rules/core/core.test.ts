import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vite-plus/test';
import { getCatalogRule } from '../../catalog.js';
import { checkStatic } from '../../engine.js';
import type { MiterConfig } from '../../types.js';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const coreFixturesDir = path.resolve(testDir, '../../../../../specs/fixtures/core');

function emptyConfig(overrides?: Partial<MiterConfig>): MiterConfig {
  return {
    profiles: {},
    rules: {},
    ignore: [],
    ...overrides,
  };
}

describe('core static rules — spec fixture conformance', () => {
  it('passes all pass*.svg and fails all fail*.svg across specs/fixtures/core/*', async () => {
    const entries = await fs.readdir(coreFixturesDir, { withFileTypes: true });
    const ruleDirs = entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    expect(ruleDirs).toHaveLength(10);

    for (const slug of ruleDirs) {
      const ruleId = `miter/core/${slug}`;
      const dirPath = path.join(coreFixturesDir, slug);
      const files = (await fs.readdir(dirPath)).filter((name) => name.endsWith('.svg')).sort();
      const passFiles = files.filter((name) => name.startsWith('pass'));
      const failFiles = files.filter((name) => name.startsWith('fail'));

      expect(passFiles.length).toBeGreaterThanOrEqual(1);
      expect(failFiles.length).toBeGreaterThanOrEqual(1);

      for (const fileName of passFiles) {
        const source = await fs.readFile(path.join(dirPath, fileName), 'utf8');
        const report = checkStatic([{ file: `specs/fixtures/core/${slug}/${fileName}`, source }]);
        expect(report.fatal, `expected no fatal errors for ${fileName}`).toEqual([]);
        const hits = report.verdicts[0]?.diagnostics.filter((d) => d.ruleId === ruleId) ?? [];
        expect(hits, `expected ${ruleId} to pass ${fileName}`).toEqual([]);
      }

      for (const fileName of failFiles) {
        const source = await fs.readFile(path.join(dirPath, fileName), 'utf8');
        const report = checkStatic([{ file: `specs/fixtures/core/${slug}/${fileName}`, source }]);
        expect(report.fatal, `expected no fatal errors for ${fileName}`).toEqual([]);
        const hits = report.verdicts[0]?.diagnostics.filter((d) => d.ruleId === ruleId) ?? [];
        expect(hits.length, `expected ${ruleId} to fail ${fileName}`).toBeGreaterThanOrEqual(1);
        const meta = getCatalogRule(ruleId);
        expect(meta).toBeDefined();
        expect(hits[0]?.why).toBe(meta?.why);
        expect(hits[0]?.fix).toBe(meta?.implementAndFix);
        expect(hits[0]?.doNot).toBe(meta?.doNot);
      }
    }
  });
});

describe('defs-id-collision', () => {
  it('flags cross-file duplicate custom defs IDs in batch mode while passing individually', () => {
    const a = {
      file: 'a.svg',
      source:
        '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><defs><linearGradient id="badge-grad"/></defs><rect fill="url(#badge-grad)" width="24" height="24"/></svg>',
    };
    const b = {
      file: 'b.svg',
      source:
        '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><defs><linearGradient id="badge-grad"/></defs><rect fill="url(#badge-grad)" width="24" height="24"/></svg>',
    };

    expect(
      checkStatic([a]).verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/core/defs-id-collision',
      ),
    ).toEqual([]);
    const batch = checkStatic([a, b]);
    expect(
      batch.verdicts
        .flatMap((v) => v.diagnostics)
        .some((d) => d.ruleId === 'miter/core/defs-id-collision' && d.severity === 'error'),
    ).toBe(true);
  });

  it('excludes standalone SVGs from cross-file duplicate checks while preserving inline cross-file and single-file duplicate errors', () => {
    const sa1 = {
      file: 'standalone-a.svg',
      source:
        '<svg viewBox="0 0 100 100" data-miter-profile="standalone" role="img"><title>A</title><defs><linearGradient id="brand-grad"/></defs><rect fill="url(#brand-grad)" width="100" height="100"/></svg>',
    };
    const sa2 = {
      file: 'standalone-b.svg',
      source:
        '<svg viewBox="0 0 100 100" data-miter-profile="standalone" role="img"><title>B</title><defs><linearGradient id="brand-grad"/></defs><rect fill="url(#brand-grad)" width="100" height="100"/></svg>',
    };
    const inline1 = {
      file: 'inline-a.svg',
      source:
        '<svg viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false"><defs><linearGradient id="brand-grad"/></defs><rect fill="url(#brand-grad)" width="24" height="24"/></svg>',
    };
    const inline2 = {
      file: 'inline-b.svg',
      source:
        '<svg viewBox="0 0 100 100" data-miter-profile="illustration" role="img"><title>C</title><defs><linearGradient id="brand-grad"/></defs><rect fill="url(#brand-grad)" width="100" height="100"/></svg>',
    };

    const standaloneBatch = checkStatic([sa1, sa2]);
    expect(
      standaloneBatch.verdicts
        .flatMap((v) => v.diagnostics)
        .filter((d) => d.ruleId === 'miter/core/defs-id-collision'),
    ).toEqual([]);

    const mixedBatch = checkStatic([sa1, inline1, inline2]);
    const crossHits = mixedBatch.verdicts
      .flatMap((v) => v.diagnostics)
      .filter(
        (d) =>
          d.ruleId === 'miter/core/defs-id-collision' &&
          d.evidence['kind'] === 'cross-file-duplicate',
      );
    expect(crossHits).toHaveLength(2);
    expect(crossHits.every((d) => d.severity === 'error')).toBe(true);
    expect(crossHits.map((d) => d.file).sort()).toEqual(['inline-a.svg', 'inline-b.svg']);

    const dupStandalone = {
      file: 'dup-standalone.svg',
      source:
        '<svg viewBox="0 0 100 100" data-miter-profile="standalone" role="img"><title>D</title><defs><clipPath id="hero-clip"/><clipPath id="hero-clip"/></defs></svg>',
    };
    expect(
      checkStatic([dupStandalone]).verdicts[0]?.diagnostics.find(
        (d) => d.ruleId === 'miter/core/defs-id-collision',
      )?.severity,
    ).toBe('error');
  });

  it('flags generic exporter IDs as error on web profiles and warn on standalone, while duplicates are always error', () => {
    const genericIds = [
      'clip0',
      'clipPath1',
      'paint0_linear',
      'filter0_d',
      'grad1',
      'mask0',
      'Layer_1',
    ];

    for (const id of genericIds) {
      const svg = `<svg viewBox="0 0 100 100" role="img"><title>T</title><defs><clipPath id="${id}"/></defs></svg>`;
      const webReport = checkStatic([{ file: 'web.svg', source: svg }], {
        flagProfile: 'illustration',
      });
      expect(
        webReport.verdicts[0]?.diagnostics.find((d) => d.ruleId === 'miter/core/defs-id-collision')
          ?.severity,
        `expected error for ${id} on illustration`,
      ).toBe('error');

      const standaloneReport = checkStatic([{ file: 'camo.svg', source: svg }], {
        flagProfile: 'standalone',
      });
      expect(
        standaloneReport.verdicts[0]?.diagnostics.find(
          (d) => d.ruleId === 'miter/core/defs-id-collision',
        )?.severity,
        `expected warn for ${id} on standalone`,
      ).toBe('warn');
    }

    const dupStandalone =
      '<svg viewBox="0 0 100 100" data-miter-profile="standalone" role="img"><title>T</title><defs><clipPath id="hero-clip"/><clipPath id="hero-clip"/></defs></svg>';
    const dupReport = checkStatic([{ file: 'dup.svg', source: dupStandalone }]);
    expect(
      dupReport.verdicts[0]?.diagnostics.find((d) => d.ruleId === 'miter/core/defs-id-collision')
        ?.severity,
    ).toBe('error');

    const semanticStandalone =
      '<svg viewBox="0 0 100 100" data-miter-profile="standalone" role="img"><title>T</title><defs><clipPath id="hero-bar-clip"/><pattern id="bp-grid"/></defs></svg>';
    expect(
      checkStatic([{ file: 'ok.svg', source: semanticStandalone }]).verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/core/defs-id-collision',
      ),
    ).toEqual([]);
  });
});

describe('structure, color, perf-a11y, and security profile semantics', () => {
  it('enforces require-viewbox for missing, lowercase, zero, negative, and malformed values', () => {
    const cases = [
      '<svg width="24" height="24" aria-hidden="true" focusable="false"/>',
      '<svg viewbox="0 0 24 24" aria-hidden="true" focusable="false"/>',
      '<svg viewBox="0 0 0 24" aria-hidden="true" focusable="false"/>',
      '<svg viewBox="0 0 24 -5" aria-hidden="true" focusable="false"/>',
      '<svg viewBox="0 0 24" aria-hidden="true" focusable="false"/>',
    ];
    for (const source of cases) {
      const report = checkStatic([{ file: 'bad-vb.svg', source }]);
      expect(
        report.verdicts[0]?.diagnostics.some(
          (d) => d.ruleId === 'miter/core/require-viewbox' && d.severity === 'error',
        ),
        `expected viewBox error for ${source}`,
      ).toBe(true);
    }
  });

  it('respects coordinate-precision decimals override and ignores opacity/offset/stdDeviation', () => {
    const svg =
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="1.234" y="2.5" width="10" height="10" opacity="0.12345" fill="currentColor"/><path d="M1.234 5.678L9 9" stroke="currentColor"/></svg>';

    const defaultReport = checkStatic([{ file: 'prec.svg', source: svg }]);
    const defaultHits =
      defaultReport.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/core/coordinate-precision',
      ) ?? [];
    expect(defaultHits).toHaveLength(2);

    const relaxedReport = checkStatic([{ file: 'prec.svg', source: svg }], {
      config: emptyConfig({
        rules: {
          'miter/core/coordinate-precision': { decimals: 3 },
        },
      }),
    });
    expect(
      relaxedReport.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/core/coordinate-precision',
      ),
    ).toEqual([]);

    const opacityOnly =
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><defs><linearGradient id="g"><stop offset="0.12345" stop-color="currentColor"/></linearGradient><filter id="f"><feGaussianBlur stdDeviation="1.2345"/></filter></defs><rect x="1.5" y="2.25" width="10" height="10" opacity="0.33333" fill="currentColor"/></svg>';
    expect(
      checkStatic([{ file: 'op.svg', source: opacityOnly }]).verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/core/coordinate-precision',
      ),
    ).toEqual([]);
  });

  it('enforces no-hardcoded-color profile severities, skips var() fallbacks, and reports CSS line/col', () => {
    const svg = [
      '<svg viewBox="0 0 100 100" role="img">',
      '  <title>Card</title>',
      '  <style>',
      '    .bg { fill: #112233; stroke: var(--accent, #ff0000); }',
      '  </style>',
      '  <rect class="bg" width="80" height="60" style="fill: oklch(0.5 0.2 20);" stroke="red"/>',
      '</svg>',
    ].join('\n');

    const iconHits =
      checkStatic([{ file: 'i.svg', source: svg }], {
        flagProfile: 'icon',
      }).verdicts[0]?.diagnostics.filter((d) => d.ruleId === 'miter/core/no-hardcoded-color') ?? [];
    expect(iconHits.length).toBeGreaterThanOrEqual(3);
    expect(iconHits.every((d) => d.severity === 'error')).toBe(true);
    expect(iconHits.some((d) => d.location.line === 4)).toBe(true);
    expect(
      iconHits.some(
        (d) =>
          typeof d.evidence['value'] === 'string' &&
          d.evidence['value'].toLowerCase().includes('#ff0000'),
      ),
    ).toBe(false);

    const diagramHits =
      checkStatic([{ file: 'd.svg', source: svg }], {
        flagProfile: 'diagram',
      }).verdicts[0]?.diagnostics.filter((d) => d.ruleId === 'miter/core/no-hardcoded-color') ?? [];
    expect(diagramHits.every((d) => d.severity === 'warn')).toBe(true);

    const standaloneReport = checkStatic([{ file: 's.svg', source: svg }], {
      flagProfile: 'standalone',
    });
    expect(
      standaloneReport.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/core/no-hardcoded-color',
      ),
    ).toEqual([]);
    expect(
      standaloneReport.verdicts[0]?.skipped.some(
        (s) => s.ruleId === 'miter/core/no-hardcoded-color' && s.reason === 'PROFILE_EXCLUDED',
      ),
    ).toBe(true);
  });

  it('enforces node-budget limits per profile (16/300/500/500) and config maxNodes override', () => {
    const makeSvg = (count: number, profile: 'icon' | 'illustration' | 'diagram' | 'standalone') =>
      `<svg viewBox="0 0 100 100" data-miter-profile="${profile}" role="img"><title>T</title>${Array.from({ length: count }, () => '<circle cx="1" cy="1" r="1"/>').join('')}</svg>`;

    const icon16 = checkStatic([{ file: 'i16.svg', source: makeSvg(16, 'icon') }]);
    expect(
      icon16.verdicts[0]?.diagnostics.filter((d) => d.ruleId === 'miter/core/node-budget'),
    ).toEqual([]);
    const icon17 = checkStatic([{ file: 'i17.svg', source: makeSvg(17, 'icon') }]);
    expect(
      icon17.verdicts[0]?.diagnostics.filter((d) => d.ruleId === 'miter/core/node-budget'),
    ).toHaveLength(1);

    const ill300 = checkStatic([{ file: 'ill300.svg', source: makeSvg(300, 'illustration') }]);
    expect(
      ill300.verdicts[0]?.diagnostics.filter((d) => d.ruleId === 'miter/core/node-budget'),
    ).toEqual([]);
    const ill301 = checkStatic([{ file: 'ill301.svg', source: makeSvg(301, 'illustration') }]);
    expect(
      ill301.verdicts[0]?.diagnostics.filter((d) => d.ruleId === 'miter/core/node-budget'),
    ).toHaveLength(1);

    const diag500 = checkStatic([{ file: 'd500.svg', source: makeSvg(500, 'diagram') }]);
    expect(
      diag500.verdicts[0]?.diagnostics.filter((d) => d.ruleId === 'miter/core/node-budget'),
    ).toEqual([]);
    const diag501 = checkStatic([{ file: 'd501.svg', source: makeSvg(501, 'diagram') }]);
    expect(
      diag501.verdicts[0]?.diagnostics.filter((d) => d.ruleId === 'miter/core/node-budget'),
    ).toHaveLength(1);

    const sa501 = checkStatic([{ file: 's501.svg', source: makeSvg(501, 'standalone') }]);
    expect(
      sa501.verdicts[0]?.diagnostics.filter((d) => d.ruleId === 'miter/core/node-budget'),
    ).toHaveLength(1);

    const customMax = checkStatic([{ file: 'i17.svg', source: makeSvg(17, 'icon') }], {
      config: emptyConfig({
        rules: {
          'miter/core/node-budget': { maxNodes: 24 },
        },
      }),
    });
    expect(
      customMax.verdicts[0]?.diagnostics.filter((d) => d.ruleId === 'miter/core/node-budget'),
    ).toEqual([]);
  });

  it('escalates expensive-filter to error on icon or animated targets, and warns on static non-icon profiles', () => {
    const staticBlur =
      '<svg viewBox="0 0 100 100" data-miter-profile="illustration" role="img"><title>T</title><defs><filter id="blur-fx"><feGaussianBlur stdDeviation="2"/></filter></defs><rect width="50" height="50" fill="var(--fg)" filter="url(#blur-fx)"/></svg>';
    expect(
      checkStatic([{ file: 'static.svg', source: staticBlur }]).verdicts[0]?.diagnostics.find(
        (d) => d.ruleId === 'miter/core/expensive-filter',
      )?.severity,
    ).toBe('warn');

    const animatedSimpleFilter =
      '<svg viewBox="0 0 100 100" data-miter-profile="illustration" role="img"><title>T</title><style>.pulse { animation: p 1s infinite; }</style><defs><filter id="tint-fx"><feColorMatrix type="saturate" values="0"/></filter></defs><rect class="pulse" width="50" height="50" fill="var(--fg)" filter="url(#tint-fx)"/></svg>';
    expect(
      checkStatic([
        { file: 'anim.svg', source: animatedSimpleFilter },
      ]).verdicts[0]?.diagnostics.find((d) => d.ruleId === 'miter/core/expensive-filter')?.severity,
    ).toBe('error');

    const smilBlur =
      '<svg viewBox="0 0 100 100" data-miter-profile="diagram" role="img"><title>T</title><defs><filter id="turb"><feTurbulence baseFrequency="0.02"/></filter></defs><rect width="50" height="50" fill="var(--fg)" filter="url(#turb)"><animate attributeName="opacity" from="0" to="1" dur="1s"/></rect></svg>';
    expect(
      checkStatic([{ file: 'smil.svg', source: smilBlur }]).verdicts[0]?.diagnostics.find(
        (d) => d.ruleId === 'miter/core/expensive-filter',
      )?.severity,
    ).toBe('error');

    const smilPrimitive =
      '<svg viewBox="0 0 100 100" data-miter-profile="illustration" role="img"><title>T</title><defs><filter id="blur-anim"><feGaussianBlur stdDeviation="2"><animate attributeName="stdDeviation" from="1" to="4" dur="1s"/></feGaussianBlur></filter></defs><rect width="50" height="50" fill="var(--fg)" filter="url(#blur-anim)"/></svg>';
    expect(
      checkStatic([{ file: 'prim.svg', source: smilPrimitive }]).verdicts[0]?.diagnostics.find(
        (d) => d.ruleId === 'miter/core/expensive-filter',
      )?.severity,
    ).toBe('error');

    const filterInAnimatedGroup =
      '<svg viewBox="0 0 100 100" data-miter-profile="illustration" role="img"><title>T</title><style>.pulse { animation: p 1s infinite; }</style><defs><filter id="tint-fx"><feColorMatrix type="saturate" values="0"/></filter></defs><g class="pulse"><rect width="50" height="50" fill="var(--fg)" filter="url(#tint-fx)"/></g></svg>';
    expect(
      checkStatic([
        { file: 'child.svg', source: filterInAnimatedGroup },
      ]).verdicts[0]?.diagnostics.find((d) => d.ruleId === 'miter/core/expensive-filter')?.severity,
    ).toBe('error');

    const filterWrappingAnimatedChild =
      '<svg viewBox="0 0 100 100" data-miter-profile="illustration" role="img"><title>T</title><style>.pulse { animation: p 1s infinite; }</style><defs><filter id="tint-fx"><feColorMatrix type="saturate" values="0"/></filter></defs><g filter="url(#tint-fx)"><rect class="pulse" width="50" height="50" fill="var(--fg)"/></g></svg>';
    expect(
      checkStatic([
        { file: 'parent.svg', source: filterWrappingAnimatedChild },
      ]).verdicts[0]?.diagnostics.find((d) => d.ruleId === 'miter/core/expensive-filter')?.severity,
    ).toBe('error');
  });

  it('inspects CSS custom property Raw values in no-unsafe-embed and standalone-camo-safe', () => {
    const unsafeCustomProp = [
      '<svg viewBox="0 0 100 100" role="img">',
      '  <title>Unsafe Custom Props</title>',
      '  <style>',
      '    :root { --bg: url(https://evil.example/x.png); --js: url(javascript:alert(1)); }',
      '  </style>',
      '  <rect width="50" height="50" style="--inline-bg: url(https://evil.example/y.png); --inline-js: url(javascript:alert(2));"/>',
      '</svg>',
    ].join('\n');

    const unsafeHits =
      checkStatic([
        { file: 'raw-unsafe.svg', source: unsafeCustomProp },
      ]).verdicts[0]?.diagnostics.filter((d) => d.ruleId === 'miter/core/no-unsafe-embed') ?? [];
    expect(unsafeHits).toHaveLength(4);
    expect(unsafeHits.some((d) => d.location.line === 4)).toBe(true);
    expect(unsafeHits.some((d) => d.location.line === 6)).toBe(true);

    const camoCustomProp = [
      '<svg viewBox="0 0 100 100" role="img">',
      '  <title>Camo Custom Props</title>',
      '  <style>',
      '    .card { --c: var(--host-fg); }',
      '  </style>',
      '  <rect width="50" height="50" style="--inline-c: var(--host-bg);"/>',
      '</svg>',
    ].join('\n');

    const camoHits =
      checkStatic([{ file: 'raw-camo.svg', source: camoCustomProp }], {
        flagProfile: 'standalone',
      }).verdicts[0]?.diagnostics.filter((d) => d.ruleId === 'miter/core/standalone-camo-safe') ??
      [];
    expect(camoHits).toHaveLength(2);
    expect(camoHits.some((d) => d.location.line === 4)).toBe(true);
    expect(camoHits.some((d) => d.location.line === 6)).toBe(true);
  });

  it('checks require-a11y-semantics per profile', () => {
    const decorativeIcon =
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false"><path d="M2 2h20" stroke="currentColor"/></svg>';
    expect(
      checkStatic([{ file: 'dec.svg', source: decorativeIcon }]).verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/core/require-a11y-semantics',
      ),
    ).toEqual([]);

    const missingFocusable =
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true"><path d="M2 2h20" stroke="currentColor"/></svg>';
    expect(
      checkStatic([{ file: 'nofoc.svg', source: missingFocusable }]).verdicts[0]?.diagnostics.some(
        (d) => d.ruleId === 'miter/core/require-a11y-semantics',
      ),
    ).toBe(true);

    const hiddenDiagram =
      '<svg viewBox="0 0 100 100" data-miter-profile="diagram" aria-hidden="true" focusable="false"><rect width="20" height="20"/></svg>';
    expect(
      checkStatic([{ file: 'hdiag.svg', source: hiddenDiagram }]).verdicts[0]?.diagnostics.some(
        (d) => d.ruleId === 'miter/core/require-a11y-semantics',
      ),
    ).toBe(true);
  });

  it('blocks unsafe embeds while allowing XML namespaces, and enforces camo/foreignObject rules per profile', () => {
    const unsafe = [
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 100 100" role="img">',
      '  <title>Unsafe</title>',
      '  <style>@import url("https://example.com/font.css"); .bg { background: url(https://example.com/a.png); }</style>',
      '  <a href="javascript:alert(1)"><image xlink:href="https://example.com/x.png" width="10" height="10" onclick="run()"/></a>',
      '</svg>',
    ].join('\n');

    const unsafeHits =
      checkStatic([{ file: 'u.svg', source: unsafe }]).verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/core/no-unsafe-embed',
      ) ?? [];
    expect(unsafeHits.length).toBeGreaterThanOrEqual(5);
    expect(
      unsafeHits.some(
        (d) => typeof d.evidence['value'] === 'string' && d.evidence['value'].includes('w3.org'),
      ),
    ).toBe(false);

    const camoSvg =
      '<svg viewBox="0 0 100 100" role="img"><title>T</title><style>.x { fill: var(--fg); }</style><foreignObject width="50" height="20"><div/></foreignObject></svg>';
    const standaloneHits =
      checkStatic([{ file: 'c.svg', source: camoSvg }], { flagProfile: 'standalone' }).verdicts[0]
        ?.diagnostics ?? [];
    expect(
      standaloneHits.filter((d) => d.ruleId === 'miter/core/standalone-camo-safe').length,
    ).toBeGreaterThanOrEqual(2);
    expect(
      standaloneHits.filter((d) => d.ruleId === 'miter/core/no-foreign-object-export'),
    ).toEqual([]);

    const diagramHits =
      checkStatic([{ file: 'c.svg', source: camoSvg }], { flagProfile: 'diagram' }).verdicts[0]
        ?.diagnostics ?? [];
    expect(diagramHits.filter((d) => d.ruleId === 'miter/core/standalone-camo-safe')).toEqual([]);
    expect(diagramHits.filter((d) => d.ruleId === 'miter/core/no-foreign-object-export')).toEqual(
      [],
    );
  });

  it('supports rule severity overrides (off | warn | error) and reports fatal parse errors', () => {
    const svg =
      '<svg data-miter-profile="icon" width="24" height="24" aria-hidden="true" focusable="false"/>';

    const offReport = checkStatic([{ file: 'x.svg', source: svg }], {
      config: emptyConfig({ rules: { 'miter/core/require-viewbox': 'off' } }),
    });
    expect(offReport.verdicts[0]?.diagnostics).toEqual([]);
    expect(
      offReport.verdicts[0]?.skipped.some(
        (s) => s.ruleId === 'miter/core/require-viewbox' && s.reason === 'RULE_DISABLED',
      ),
    ).toBe(true);

    const warnReport = checkStatic([{ file: 'x.svg', source: svg }], {
      config: emptyConfig({ rules: { 'miter/core/require-viewbox': { severity: 'warn' } } }),
    });
    expect(warnReport.verdicts[0]?.diagnostics[0]?.severity).toBe('warn');
    expect(warnReport.summary).toEqual({ errors: 0, warnings: 1, infos: 0 });

    const fatalReport = checkStatic([{ file: 'broken.svg', source: '<svg>' }]);
    expect(fatalReport.fatal).toHaveLength(1);
    expect(fatalReport.fatal[0]?.code).toBe('MTR-PARSE-001');
    expect(fatalReport.verdicts[0]?.fatal?.code).toBe('MTR-PARSE-001');
  });
});
