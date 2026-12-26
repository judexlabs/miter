import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vite-plus/test';
import { getCatalogRule } from '../../catalog.js';
import { checkStatic } from '../../engine.js';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const specsFixturesDir = path.resolve(testDir, '../../../../../specs/fixtures');
const motionFixturesDir = path.join(specsFixturesDir, 'motion');
const nonScalingFixturesDir = path.join(specsFixturesDir, 'diagram', 'non-scaling-stroke');

async function assertRuleFixtures(
  ruleId: string,
  dirPath: string,
  relPrefix: string,
): Promise<void> {
  const files = (await fs.readdir(dirPath)).filter((name) => name.endsWith('.svg')).sort();
  const passFiles = files.filter((name) => name.startsWith('pass'));
  const failFiles = files.filter((name) => name.startsWith('fail'));

  expect(passFiles.length).toBeGreaterThanOrEqual(1);
  expect(failFiles.length).toBeGreaterThanOrEqual(1);

  for (const fileName of passFiles) {
    const source = await fs.readFile(path.join(dirPath, fileName), 'utf8');
    const report = checkStatic([{ file: `${relPrefix}/${fileName}`, source }]);
    expect(report.fatal).toEqual([]);
    const hits = report.verdicts[0]?.diagnostics.filter((d) => d.ruleId === ruleId) ?? [];
    expect(hits, `expected ${ruleId} to pass ${fileName}`).toEqual([]);
  }

  for (const fileName of failFiles) {
    const source = await fs.readFile(path.join(dirPath, fileName), 'utf8');
    const report = checkStatic([{ file: `${relPrefix}/${fileName}`, source }]);
    expect(report.fatal).toEqual([]);
    const hits = report.verdicts[0]?.diagnostics.filter((d) => d.ruleId === ruleId) ?? [];
    expect(hits.length, `expected ${ruleId} to fail ${fileName}`).toBeGreaterThanOrEqual(1);
    const meta = getCatalogRule(ruleId);
    expect(meta).toBeDefined();
    expect(hits[0]?.why).toBe(meta?.why);
    expect(hits[0]?.fix).toBe(meta?.implementAndFix);
    expect(hits[0]?.doNot).toBe(meta?.doNot);
  }
}

describe('motion and diagram static rules — spec fixture conformance', () => {
  it('passes all pass*.svg and fails all fail*.svg across specs/fixtures/motion/*', async () => {
    const entries = await fs.readdir(motionFixturesDir, { withFileTypes: true });
    const ruleDirs = entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    expect(ruleDirs).toHaveLength(5);

    for (const slug of ruleDirs) {
      await assertRuleFixtures(
        `miter/motion/${slug}`,
        path.join(motionFixturesDir, slug),
        `specs/fixtures/motion/${slug}`,
      );
    }
  });

  it('passes pass.svg and fails fail.svg for specs/fixtures/diagram/non-scaling-stroke', async () => {
    await assertRuleFixtures(
      'miter/diagram/non-scaling-stroke',
      nonScalingFixturesDir,
      'specs/fixtures/diagram/non-scaling-stroke',
    );
  });
});

describe('miter/motion/require-transform-box', () => {
  it('passes on explicit transform-box: view-box and non-transform animations', () => {
    const explicitViewBox = [
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false">',
      '  <style>',
      '    @keyframes orbit { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }',
      '    .arm { transform-box: view-box; transform-origin: 12px 12px; animation: orbit 1s linear; }',
      '    @media (prefers-reduced-motion: reduce) { .arm { animation: none; } }',
      '  </style>',
      '  <path class="arm" d="M12 4v8" stroke="currentColor"/>',
      '</svg>',
    ].join('\n');

    const viewBoxReport = checkStatic([{ file: 'viewbox.svg', source: explicitViewBox }]);
    expect(viewBoxReport.fatal).toEqual([]);
    expect(
      viewBoxReport.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/motion/require-transform-box',
      ),
    ).toEqual([]);

    const opacityOnly = [
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false">',
      '  <style>',
      '    @keyframes fade { from { opacity: 0; } to { opacity: 1; } }',
      '    .dot { animation: fade 0.3s ease-out; }',
      '    @media (prefers-reduced-motion: reduce) { .dot { animation: none; } }',
      '  </style>',
      '  <circle class="dot" cx="12" cy="12" r="4" fill="currentColor"/>',
      '</svg>',
    ].join('\n');

    const opacityReport = checkStatic([{ file: 'opacity.svg', source: opacityOnly }]);
    expect(opacityReport.fatal).toEqual([]);
    expect(
      opacityReport.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/motion/require-transform-box',
      ),
    ).toEqual([]);
  });

  it('flags missing transform-box on CSS transitions and inline transform animations', () => {
    const missingOnTransition = [
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false">',
      '  <style>',
      '    .blade { transition: transform 0.2s ease; }',
      '    .blade:hover { transform: rotate(45deg); }',
      '    @media (prefers-reduced-motion: reduce) { .blade { transition: none; } }',
      '  </style>',
      '  <rect class="blade" x="8" y="8" width="8" height="8" fill="currentColor"/>',
      '</svg>',
    ].join('\n');

    const report = checkStatic([{ file: 'trans.svg', source: missingOnTransition }]);
    expect(report.fatal).toEqual([]);
    const hits =
      report.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/motion/require-transform-box',
      ) ?? [];
    expect(hits.length).toBeGreaterThanOrEqual(1);
    expect(hits[0]?.severity).toBe('error');

    const inlineTransformAnim = [
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false">',
      '  <style>',
      '    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }',
      '    @media (prefers-reduced-motion: reduce) { .arm { animation: none; } }',
      '  </style>',
      '  <path class="arm" d="M12 4v8" stroke="currentColor" style="animation: spin 1s linear"/>',
      '</svg>',
    ].join('\n');

    const inlineReport = checkStatic([{ file: 'inline-tb.svg', source: inlineTransformAnim }]);
    expect(inlineReport.fatal).toEqual([]);
    expect(
      inlineReport.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/motion/require-transform-box',
      ),
    ).toHaveLength(1);
  });
});

describe('miter/motion/require-path-length-one', () => {
  it('skips marching-ants repeating stroke-dasharray loops (SMIL and CSS)', () => {
    const smilMarchingAnts = [
      '<svg viewBox="0 0 120 40" data-miter-profile="standalone" role="img">',
      '  <title>Marching ants</title>',
      '  <style>@media (prefers-reduced-motion: reduce) { .motion-only { display: none; } }</style>',
      '  <g class="motion-only">',
      '    <line x1="10" y1="20" x2="110" y2="20" stroke="#EA5444" stroke-width="2" stroke-dasharray="4 8">',
      '      <animate attributeName="stroke-dashoffset" from="12" to="0" dur="1.8s" repeatCount="indefinite"/>',
      '    </line>',
      '  </g>',
      '</svg>',
    ].join('\n');

    const smilReport = checkStatic([{ file: 'ants-smil.svg', source: smilMarchingAnts }]);
    expect(smilReport.fatal).toEqual([]);
    expect(
      smilReport.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/motion/require-path-length-one',
      ),
    ).toEqual([]);

    const smilWithoutRepeat = [
      '<svg viewBox="0 0 120 40" data-miter-profile="diagram" role="img">',
      '  <title>Marching ants once</title>',
      '  <style>@media (prefers-reduced-motion: reduce) { .motion-only { display: none; } }</style>',
      '  <g class="motion-only">',
      '    <line x1="10" y1="20" x2="110" y2="20" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" stroke-dasharray="4 8">',
      '      <animate attributeName="stroke-dashoffset" from="12" to="0" dur="1.8s"/>',
      '    </line>',
      '  </g>',
      '</svg>',
    ].join('\n');

    const noRepeatReport = checkStatic([{ file: 'ants-finite.svg', source: smilWithoutRepeat }]);
    expect(noRepeatReport.fatal).toEqual([]);
    expect(
      noRepeatReport.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/motion/require-path-length-one',
      ),
    ).toEqual([]);
  });

  it('fires on draw-on reveal animations without pathLength="1" (SMIL and CSS)', () => {
    const smilDrawOn = [
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" fill="none" aria-hidden="true" focusable="false">',
      '  <style>.draw:hover { stroke-dasharray: 4 8; } @media (prefers-reduced-motion: reduce) { .motion-only { display: none; } }</style>',
      '  <g class="motion-only">',
      '    <path class="draw" d="M5 13l4 4L19 7" stroke="currentColor" stroke-width="2" stroke-dasharray="28" stroke-dashoffset="28">',
      '      <animate attributeName="stroke-dashoffset" from="28" to="0" dur="0.4s" fill="freeze"/>',
      '    </path>',
      '  </g>',
      '</svg>',
    ].join('\n');

    const report = checkStatic([{ file: 'draw-smil.svg', source: smilDrawOn }]);
    expect(report.fatal).toEqual([]);
    const hits =
      report.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/motion/require-path-length-one',
      ) ?? [];
    expect(hits).toHaveLength(1);
    expect(hits[0]?.severity).toBe('warn');
  });
});

describe('miter/motion/no-layout-property-animation', () => {
  it('flags SMIL <animate attributeName="r"> on icon and exempts SMIL on standalone with reduced-motion', () => {
    const iconSmilR = [
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false">',
      '  <style>@media (prefers-reduced-motion: reduce) { .motion-only { display: none; } }</style>',
      '  <g class="motion-only">',
      '    <circle cx="12" cy="12" r="4" fill="currentColor">',
      '      <animate attributeName="r" from="4" to="8" dur="0.6s"/>',
      '    </circle>',
      '  </g>',
      '</svg>',
    ].join('\n');

    const iconReport = checkStatic([{ file: 'icon-r.svg', source: iconSmilR }]);
    expect(iconReport.fatal).toEqual([]);
    const iconHits =
      iconReport.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/motion/no-layout-property-animation',
      ) ?? [];
    expect(iconHits).toHaveLength(1);
    expect(iconHits[0]?.severity).toBe('error');

    const standaloneSmil = [
      '<svg viewBox="0 0 120 40" data-miter-profile="standalone" role="img">',
      '  <title>Standalone SMIL</title>',
      '  <style>@media (prefers-reduced-motion: reduce) { .motion-only { display: none; } }</style>',
      '  <g class="motion-only">',
      '    <rect x="0" y="10" width="20" height="4" fill="#EA5444">',
      '      <animate attributeName="x" values="0;100" dur="4s" repeatCount="indefinite"/>',
      '    </rect>',
      '  </g>',
      '</svg>',
    ].join('\n');

    const standaloneReport = checkStatic([{ file: 'standalone-x.svg', source: standaloneSmil }]);
    expect(standaloneReport.fatal).toEqual([]);
    expect(
      standaloneReport.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/motion/no-layout-property-animation',
      ),
    ).toEqual([]);
    expect(
      standaloneReport.verdicts[0]?.skipped.some(
        (s) =>
          s.ruleId === 'miter/motion/no-layout-property-animation' &&
          s.reason === 'PROFILE_EXCLUDED',
      ),
    ).toBe(true);
    expect(standaloneReport.summary).toEqual({ errors: 0, warnings: 0, infos: 0 });
  });
});

describe('miter/motion/no-unbounded-infinite-loop', () => {
  it('activates on icon only and skips :hover, :focus, [data-state], and data-motion="ambient"', () => {
    const scopedAndAmbient = [
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false">',
      '  <style>',
      '    @keyframes spin { from { opacity: 0.4; } to { opacity: 1; } }',
      '    .a:hover { animation: spin 1s linear infinite; }',
      '    .b:focus { animation: spin 1s linear infinite; }',
      '    .c[data-state="loading"] { animation: spin 1s linear infinite; }',
      '    .d { animation: spin 1s linear infinite; }',
      '    @media (prefers-reduced-motion: reduce) {',
      '      .a:hover, .b:focus, .c[data-state="loading"], .d { animation: none; }',
      '    }',
      '  </style>',
      '  <circle class="a" cx="4" cy="12" r="2" fill="currentColor"/>',
      '  <circle class="b" cx="10" cy="12" r="2" fill="currentColor"/>',
      '  <circle class="c" cx="16" cy="12" r="2" fill="currentColor"/>',
      '  <circle class="d" data-motion="ambient" cx="20" cy="12" r="2" fill="currentColor"/>',
      '</svg>',
    ].join('\n');

    const iconReport = checkStatic([{ file: 'scoped.svg', source: scopedAndAmbient }]);
    expect(iconReport.fatal).toEqual([]);
    expect(
      iconReport.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/motion/no-unbounded-infinite-loop',
      ),
    ).toEqual([]);

    const unboundedIllustration = [
      '<svg viewBox="0 0 120 120" data-miter-profile="illustration" role="img">',
      '  <title>Ambient illustration</title>',
      '  <style>',
      '    @keyframes glow { from { opacity: 0.4; } to { opacity: 1; } }',
      '    .orb { animation: glow 2s ease-in-out infinite; }',
      '    @media (prefers-reduced-motion: reduce) { .orb { animation: none; } }',
      '  </style>',
      '  <circle class="orb" cx="60" cy="60" r="20" fill="var(--accent)"/>',
      '</svg>',
    ].join('\n');

    const illReport = checkStatic([{ file: 'ill.svg', source: unboundedIllustration }]);
    expect(illReport.fatal).toEqual([]);
    expect(
      illReport.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/motion/no-unbounded-infinite-loop',
      ),
    ).toEqual([]);
    expect(
      illReport.verdicts[0]?.skipped.some(
        (s) =>
          s.ruleId === 'miter/motion/no-unbounded-infinite-loop' && s.reason === 'PROFILE_EXCLUDED',
      ),
    ).toBe(true);
  });

  it('flags unconditional SMIL repeatCount="indefinite" on icon unless data-motion="ambient" is set', () => {
    const smilInfinite = [
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false">',
      '  <style>@media (prefers-reduced-motion: reduce) { .motion-only { display: none; } }</style>',
      '  <g class="motion-only">',
      '    <circle cx="12" cy="12" r="6" fill="currentColor">',
      '      <animate attributeName="opacity" values="1;0.3;1" dur="1.5s" repeatCount="indefinite"/>',
      '    </circle>',
      '  </g>',
      '</svg>',
    ].join('\n');

    const report = checkStatic([{ file: 'smil-inf.svg', source: smilInfinite }]);
    expect(report.fatal).toEqual([]);
    const hits =
      report.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/motion/no-unbounded-infinite-loop',
      ) ?? [];
    expect(hits).toHaveLength(1);
    expect(hits[0]?.severity).toBe('warn');
  });
});

describe('miter/motion/require-reduced-motion', () => {
  it('catches CSS transitions, inline style animations, and SMIL <animate*> lacking reduced-motion coverage', () => {
    const cssTransition = [
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false">',
      '  <style>',
      '    .dot { transition: opacity 0.2s ease; }',
      '    .dot:hover { opacity: 0.5; }',
      '  </style>',
      '  <circle class="dot" cx="12" cy="12" r="6" fill="currentColor"/>',
      '</svg>',
    ].join('\n');

    const transReport = checkStatic([{ file: 'trans-rm.svg', source: cssTransition }]);
    expect(transReport.fatal).toEqual([]);
    expect(
      transReport.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/motion/require-reduced-motion',
      ).length,
    ).toBeGreaterThanOrEqual(1);

    const inlineAnim = [
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false">',
      '  <style>@keyframes fade { from { opacity: 0.2; } to { opacity: 1; } }</style>',
      '  <circle cx="12" cy="12" r="6" fill="currentColor" style="animation: fade 0.3s ease-out"/>',
      '</svg>',
    ].join('\n');

    const inlineReport = checkStatic([{ file: 'inline-rm.svg', source: inlineAnim }]);
    expect(inlineReport.fatal).toEqual([]);
    expect(
      inlineReport.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/motion/require-reduced-motion',
      ),
    ).toHaveLength(1);

    const smilNoRm = [
      '<svg viewBox="0 0 120 40" data-miter-profile="standalone" role="img">',
      '  <title>SMIL without reduced-motion</title>',
      '  <circle cx="20" cy="20" r="6" fill="#EA5444">',
      '    <animate attributeName="opacity" values="0;1;0" dur="2s" repeatCount="indefinite"/>',
      '  </circle>',
      '</svg>',
    ].join('\n');

    const smilReport = checkStatic([{ file: 'smil-no-rm.svg', source: smilNoRm }]);
    expect(smilReport.fatal).toEqual([]);
    const smilHits =
      smilReport.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/motion/require-reduced-motion',
      ) ?? [];
    expect(smilHits).toHaveLength(1);
    expect(smilHits[0]?.severity).toBe('error');
  });

  it('catches uncovered animated targets when @media (prefers-reduced-motion: reduce) only covers other selectors', () => {
    const partialCoverage = [
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false">',
      '  <style>',
      '    @keyframes fade { from { opacity: 0.2; } to { opacity: 1; } }',
      '    .a { animation: fade 0.3s ease-out; }',
      '    .b { animation: fade 0.4s ease-out; }',
      '    @media (prefers-reduced-motion: reduce) { .a { animation: none; } }',
      '  </style>',
      '  <circle class="a" cx="8" cy="12" r="3" fill="currentColor"/>',
      '  <circle class="b" cx="16" cy="12" r="3" fill="currentColor"/>',
      '</svg>',
    ].join('\n');

    const report = checkStatic([{ file: 'partial.svg', source: partialCoverage }]);
    expect(report.fatal).toEqual([]);
    const hits =
      report.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/motion/require-reduced-motion',
      ) ?? [];
    expect(hits).toHaveLength(1);
  });

  it('rejects false-negative reduced-motion patterns (SMIL animation:none, fill-mode none, multi-item, :hover)', () => {
    const cases = [
      '<svg viewBox="0 0 24 24" data-miter-profile="standalone" role="img"><title>S</title><style>@media (prefers-reduced-motion: reduce) { .a { animation: none; } }</style><circle class="a" cx="12" cy="12" r="4" fill="#EA5444"><animate attributeName="opacity" values="0;1" dur="1s"/></circle></svg>',
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false"><style>@keyframes spin { from { opacity: 0.5; } to { opacity: 1; } } .a { animation: spin 1s linear; } @media (prefers-reduced-motion: reduce) { .a { animation: 1s linear none running spin; } }</style><circle class="a" cx="12" cy="12" r="4" fill="currentColor"/></svg>',
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false"><style>@keyframes spin { from { opacity: 0.5; } to { opacity: 1; } } .a { animation: spin 1s linear; } @media (prefers-reduced-motion: reduce) { .a { animation: spin 1s, none; } }</style><circle class="a" cx="12" cy="12" r="4" fill="currentColor"/></svg>',
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false"><style>@keyframes spin { from { opacity: 0.5; } to { opacity: 1; } } .a { animation: spin 1s linear; } @media (prefers-reduced-motion: reduce) { .a:hover { animation: none; } }</style><circle class="a" cx="12" cy="12" r="4" fill="currentColor"/></svg>',
    ];
    for (const source of cases) {
      const report = checkStatic([{ file: 'rm-neg.svg', source }]);
      expect(report.fatal).toEqual([]);
      expect(
        report.verdicts[0]?.diagnostics.filter(
          (d) => d.ruleId === 'miter/motion/require-reduced-motion',
        ).length,
      ).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('miter/diagram/non-scaling-stroke', () => {
  it('runs on diagram only, skips non-stroked shapes, and does not inherit vector-effect or apply :hover overrides', () => {
    const diagramWithMixedShapes = [
      '<svg viewBox="0 0 240 120" data-miter-profile="diagram" role="img" vector-effect="non-scaling-stroke">',
      '  <title>Mixed shapes</title>',
      '  <style>.hover-nss:hover { vector-effect: non-scaling-stroke; stroke: none; }</style>',
      '  <defs><clipPath id="clip-box"><rect x="0" y="0" width="240" height="120"/></clipPath></defs>',
      '  <rect x="8" y="8" width="224" height="104" fill="var(--surface)"/>',
      '  <rect x="16" y="16" width="80" height="40" stroke="none" fill="var(--surface)"/>',
      '  <line x1="16" y1="80" x2="96" y2="80" stroke="currentColor" stroke-width="0"/>',
      '  <g vector-effect="non-scaling-stroke"><path class="hover-nss" d="M120 40h80" stroke="currentColor" stroke-width="2"/></g>',
      '</svg>',
    ].join('\n');

    const diagramReport = checkStatic([{ file: 'diag.svg', source: diagramWithMixedShapes }]);
    expect(diagramReport.fatal).toEqual([]);
    const hits =
      diagramReport.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/diagram/non-scaling-stroke',
      ) ?? [];
    expect(hits).toHaveLength(1);
    expect(hits[0]?.severity).toBe('warn');
    expect(hits[0]?.location.selector).toBe('path.hover-nss');

    const iconReport = checkStatic([{ file: 'icon.svg', source: diagramWithMixedShapes }], {
      flagProfile: 'icon',
    });
    expect(iconReport.fatal).toEqual([]);
    expect(
      iconReport.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/diagram/non-scaling-stroke',
      ),
    ).toEqual([]);
    expect(
      iconReport.verdicts[0]?.skipped.some(
        (s) => s.ruleId === 'miter/diagram/non-scaling-stroke' && s.reason === 'PROFILE_EXCLUDED',
      ),
    ).toBe(true);
  });
});
