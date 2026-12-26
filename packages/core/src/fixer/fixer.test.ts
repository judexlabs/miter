import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vite-plus/test';
import { checkStatic } from '../engine.js';
import { fixSvg } from './index.js';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const specsFixturesDir = path.resolve(testDir, '../../../../specs/fixtures');

describe('fixSvg — idempotence & semantic attribute preservation', () => {
  it('produces byte-identical output and changed: false on second run across all 6 autofixable fail fixtures', async () => {
    const targets = [
      'core/require-viewbox/fail.svg',
      'core/coordinate-precision/fail.svg',
      'core/defs-id-collision/fail.svg',
      'motion/require-transform-box/fail.svg',
      'motion/require-reduced-motion/fail.svg',
      'diagram/non-scaling-stroke/fail.svg',
    ];

    for (const rel of targets) {
      const source = await fs.readFile(path.join(specsFixturesDir, rel), 'utf8');
      const first = fixSvg({ file: `specs/fixtures/${rel}`, source });
      expect(first.fatal).toBeUndefined();
      expect(first.changed, `expected first run to modify ${rel}`).toBe(true);

      const second = fixSvg({ file: `specs/fixtures/${rel}`, source: first.source });
      expect(second.fatal).toBeUndefined();
      expect(second.source, `expected idempotent output for ${rel}`).toBe(first.source);
      expect(second.changed, `expected changed: false on second run for ${rel}`).toBe(false);
      expect(second.appliedRules).toEqual([]);
    }
  });

  it('preserves data-part, data-layer, data-motion, and data-miter-role attributes verbatim', () => {
    const svg = [
      '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" data-miter-profile="diagram" role="img">',
      '  <title>Semantic layers</title>',
      '  <defs>',
      '    <clipPath id="clip0"><rect x="0.1234" y="0.5678" width="119.999" height="79.999" data-part="frame-clip"/></clipPath>',
      '  </defs>',
      '  <style>',
      '    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }',
      '    .gear { animation: spin 1s linear; }',
      '  </style>',
      '  <g data-layer="content" clip-path="url(#clip0)">',
      '    <path class="gear" data-part="gear-tooth" data-motion="spin" data-miter-role="node" d="M10.1234 20.5678L50.9876 40.3333" stroke="currentColor" stroke-width="2"/>',
      '  </g>',
      '</svg>',
    ].join('\n');

    const first = fixSvg({ file: 'layers/gear.svg', source: svg });
    expect(first.changed).toBe(true);
    expect(first.source).toContain('data-part="frame-clip"');
    expect(first.source).toContain('data-layer="content"');
    expect(first.source).toContain('data-part="gear-tooth"');
    expect(first.source).toContain('data-motion="spin"');
    expect(first.source).toContain('data-miter-role="node"');

    const second = fixSvg({ file: 'layers/gear.svg', source: first.source });
    expect(second.source).toBe(first.source);
    expect(second.changed).toBe(false);
  });

  it('returns changed: false with fatal error on unparseable SVG input', () => {
    const broken = '<svg><rect>';
    const result = fixSvg({ file: 'broken.svg', source: broken });
    expect(result.changed).toBe(false);
    expect(result.source).toBe(broken);
    expect(result.appliedRules).toEqual([]);
    expect(result.fatal?.code).toBe('MTR-PARSE-001');
  });
});

describe('fixSvg — require-viewbox and coordinate-precision', () => {
  it('adds viewBox when positive numeric width/height exist and skips percentage dimensions', () => {
    const numeric =
      '<svg width="48" height="32" fill="none" aria-hidden="true" focusable="false"><path d="M4 16h40" stroke="currentColor"/></svg>';
    const fixed = fixSvg({ file: 'icon.svg', source: numeric });
    expect(fixed.changed).toBe(true);
    expect(fixed.appliedRules).toContain('miter/core/require-viewbox');
    expect(fixed.source).toContain('viewBox="0 0 48 32"');
    expect(
      fixed.report.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/core/require-viewbox',
      ),
    ).toEqual([]);

    const percent =
      '<svg width="100%" height="100%" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="5" fill="currentColor"/></svg>';
    const untouched = fixSvg({ file: 'pct.svg', source: percent });
    expect(untouched.changed).toBe(false);
    expect(untouched.source).toBe(percent);
    expect(untouched.appliedRules).not.toContain('miter/core/require-viewbox');
  });

  it('rounds path d and geometric attrs to configured decimals without touching opacity/offset/stdDeviation', () => {
    const svg = [
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false">',
      '  <defs>',
      '    <linearGradient id="brand-grad"><stop offset="0.12345" stop-color="currentColor"/></linearGradient>',
      '    <filter id="soft-blur"><feGaussianBlur stdDeviation="1.23456"/></filter>',
      '  </defs>',
      '  <rect x="1.2345" y="2.6789" width="10.555" height="8.001" opacity="0.12345" fill="currentColor"/>',
      '  <path d="M4.123456 12.987654L11.543219 18.765432" stroke="currentColor"/>',
      '</svg>',
    ].join('\n');

    const fixed = fixSvg({ file: 'prec.svg', source: svg });
    expect(fixed.changed).toBe(true);
    expect(fixed.appliedRules).toContain('miter/core/coordinate-precision');
    expect(fixed.source).toContain('x="1.23"');
    expect(fixed.source).toContain('y="2.68"');
    expect(fixed.source).toContain('opacity="0.12345"');
    expect(fixed.source).toContain('offset="0.12345"');
    expect(fixed.source).toContain('stdDeviation="1.23456"');
    expect(
      fixed.report.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/core/coordinate-precision',
      ),
    ).toEqual([]);

    const customPrecision = fixSvg(
      { file: 'prec.svg', source: svg },
      {
        config: {
          profiles: {},
          rules: { 'miter/core/coordinate-precision': { decimals: 3 } },
          ignore: [],
        },
      },
    );
    expect(customPrecision.source).toContain('x="1.234"');
    expect(customPrecision.source).toContain('y="2.679"');
  });
});

describe('fixSvg — defs-id-collision', () => {
  it('prefixes generic IDs deterministically across id, url(#id), href, xlink:href, and <style> without double-prefixing', () => {
    const svg = [
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 120 80" data-miter-profile="illustration" role="img">',
      '  <title>Defs refs</title>',
      '  <style>',
      '    .clipped { clip-path: url(#clip0); --bg: url(#paint0_linear); }',
      '    #clip0 { opacity: 1; }',
      '  </style>',
      '  <defs>',
      '    <clipPath id="clip0"><rect width="100" height="60"/></clipPath>',
      '    <linearGradient id="paint0_linear"><stop offset="0" stop-color="var(--fg)"/></linearGradient>',
      '    <symbol id="Layer_1"><circle cx="10" cy="10" r="4"/></symbol>',
      '  </defs>',
      '  <clipPath id="mask0"><rect width="40" height="40"/></clipPath>',
      '  <rect class="clipped" width="120" height="80" fill="url(#paint0_linear)" clip-path="url(#clip0)" mask="url(#mask0)"/>',
      '  <use href="#Layer_1" x="10" y="10"/>',
      '  <use xlink:href="#Layer_1" x="30" y="10"/>',
      '  <clipPath id="clip0-custom"><rect width="10" height="10"/></clipPath>',
      '  <rect width="10" height="10" clip-path="url(#clip0-custom)"/>',
      '</svg>',
    ].join('\n');

    const first = fixSvg({ file: 'assets/card.svg', source: svg });
    expect(first.changed).toBe(true);
    expect(first.appliedRules).toContain('miter/core/defs-id-collision');

    const clipMatch = /id="(m-[0-9a-f]{6}-clip0)"/.exec(first.source);
    expect(clipMatch).not.toBeNull();
    const prefixedClip = clipMatch?.[1] ?? '';
    const prefix = prefixedClip.slice(0, 9);

    expect(first.source).toContain(`clip-path="url(#${prefixedClip})"`);
    expect(first.source).toContain(`clip-path: url(#${prefixedClip})`);
    expect(first.source).toContain(`#${prefixedClip} {`);
    expect(first.source).toContain(`fill="url(#${prefix}paint0_linear)"`);
    expect(first.source).toContain(`--bg: url(#${prefix}paint0_linear)`);
    expect(first.source).toContain(`id="${prefix}mask0"`);
    expect(first.source).toContain(`mask="url(#${prefix}mask0)"`);
    expect(first.source).toContain(`id="${prefix}Layer_1"`);
    expect(first.source).toContain(`href="#${prefix}Layer_1"`);
    expect(first.source).toContain(`xlink:href="#${prefix}Layer_1"`);
    expect(first.source).not.toContain('id="clip0"');
    expect(first.source).toContain('id="clip0-custom"');
    expect(first.source).toContain('clip-path="url(#clip0-custom)"');

    expect(
      first.report.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/core/defs-id-collision',
      ),
    ).toEqual([]);

    const second = fixSvg({ file: 'assets/card.svg', source: first.source });
    expect(second.source).toBe(first.source);
    expect(second.changed).toBe(false);
    expect(second.source).not.toMatch(/m-[0-9a-f]{6}-m-[0-9a-f]{6}-/);

    const alreadyPrefixed =
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><defs><clipPath id="m-a1b2c3-clip0"/></defs><rect clip-path="url(#m-a1b2c3-clip0)" width="24" height="24" fill="currentColor"/></svg>';
    const skipRes = fixSvg({ file: 'other.svg', source: alreadyPrefixed });
    expect(skipRes.changed).toBe(false);
    expect(skipRes.source).toBe(alreadyPrefixed);
  });

  it('uses content hash deterministically for inline inputs and disambiguates duplicate IDs in the same document', () => {
    const inlineSvg =
      '<svg viewBox="0 0 40 40" data-miter-profile="illustration" role="img"><title>Dup</title><defs><clipPath id="hero-clip"/><clipPath id="hero-clip"/></defs><rect clip-path="url(#hero-clip)" width="40" height="40" fill="var(--fg)"/></svg>';

    const runA = fixSvg({ file: '<inline>', source: inlineSvg });
    const runB = fixSvg({ file: '<inline>', source: inlineSvg });
    expect(runA.source).toBe(runB.source);
    expect(runA.source).toMatch(/id="m-[0-9a-f]{6}-hero-clip"/);
    expect(runA.source).toMatch(/id="m-[0-9a-f]{6}-hero-clip-2"/);
    expect(
      runA.report.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/core/defs-id-collision',
      ),
    ).toEqual([]);
  });
});

describe('fixSvg — motion and diagram safety boundaries', () => {
  it('scopes CSS reduced-motion injection to svg[data-miter-scope="m-<6hex>"], avoids global * {, and leaves SMIL untouched', () => {
    const cssOnly = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false">',
      '  <style>',
      '    @keyframes fade { from { opacity: 0.2; } to { opacity: 1; } }',
      '    .dot { animation: fade 0.3s ease-out; }',
      '  </style>',
      '  <circle class="dot" cx="12" cy="12" r="6" fill="currentColor"/>',
      '</svg>',
    ].join('\n');

    const fixed = fixSvg({ file: 'icons/dot.svg', source: cssOnly });
    expect(fixed.changed).toBe(true);
    expect(fixed.appliedRules).toContain('miter/motion/require-reduced-motion');
    expect(fixed.source).toMatch(/data-miter-scope="m-[0-9a-f]{6}"/);
    expect(fixed.source).toMatch(/svg\[data-miter-scope="m-[0-9a-f]{6}"\]/);
    expect(fixed.source).not.toContain('\n  * {');
    expect(fixed.source).not.toMatch(/(?:^|\n|\{)\s*\*\s*\{/);
    expect(
      fixed.report.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/motion/require-reduced-motion',
      ),
    ).toEqual([]);

    const rootTag = /<svg\b[^>]*>/.exec(fixed.source)?.[0] ?? '';
    expect(rootTag.match(/data-miter-scope=/g) ?? []).toHaveLength(1);

    const second = fixSvg({ file: 'icons/dot.svg', source: fixed.source });
    expect(second.source).toBe(fixed.source);
    expect(second.changed).toBe(false);
    const secondRootTag = /<svg\b[^>]*>/.exec(second.source)?.[0] ?? '';
    expect(secondRootTag.match(/data-miter-scope=/g) ?? []).toHaveLength(1);

    const smilOnly = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40" data-miter-profile="standalone" role="img">',
      '  <title>SMIL pulse</title>',
      '  <circle cx="20" cy="20" r="6" fill="#EA5444">',
      '    <animate attributeName="opacity" values="0;1;0" dur="2s" repeatCount="indefinite"/>',
      '  </circle>',
      '</svg>',
    ].join('\n');

    const smilFixed = fixSvg({ file: 'standalone/pulse.svg', source: smilOnly });
    expect(smilFixed.changed).toBe(false);
    expect(smilFixed.source).toBe(smilOnly);
    expect(smilFixed.appliedRules).not.toContain('miter/motion/require-reduced-motion');
    expect(
      smilFixed.report.verdicts[0]?.diagnostics.some(
        (d) => d.ruleId === 'miter/motion/require-reduced-motion',
      ),
    ).toBe(true);
  });

  it('reuses existing data-miter-scope when fixing a newly added CSS animation without duplicating the attribute', () => {
    const svg = [
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" data-miter-scope="m-deadbe" aria-hidden="true" focusable="false">',
      '  <style>',
      '    @keyframes pulse { from { opacity: 0.4; } to { opacity: 1; } }',
      '    .a { animation: pulse 0.5s ease; }',
      '  </style>',
      '  <circle class="a" cx="12" cy="12" r="4" fill="currentColor"/>',
      '</svg>',
    ].join('\n');

    const res = fixSvg({ file: 'other.svg', source: svg });
    expect(res.changed).toBe(true);
    const rootTag = /<svg\b[^>]*>/.exec(res.source)?.[0] ?? '';
    expect(rootTag.match(/data-miter-scope=/g) ?? []).toHaveLength(1);
    expect(res.source).toContain('data-miter-scope="m-deadbe"');
    expect(res.source).toContain('svg[data-miter-scope="m-deadbe"]');
  });

  it('fixes only CSS animations in mixed CSS+SMIL SVGs without hiding SMIL nodes, and handles CDATA style blocks', () => {
    const mixed = [
      '<svg viewBox="0 0 80 40" data-miter-profile="illustration" role="img">',
      '  <title>Mixed motion</title>',
      '  <style><![CDATA[',
      '    @keyframes fade { from { opacity: 0.4; } to { opacity: 1; } }',
      '    .dot { animation: fade 0.5s ease; }',
      '    .clipped { clip-path: url(#clip0); }',
      '  ]]></style>',
      '  <defs><clipPath id="clip0"><rect width="80" height="40"/></clipPath></defs>',
      '  <circle class="dot clipped" cx="20" cy="20" r="6" fill="var(--fg)"/>',
      '  <circle cx="60" cy="20" r="6" fill="var(--fg)">',
      '    <animate attributeName="opacity" values="0;1;0" dur="2s" repeatCount="indefinite"/>',
      '  </circle>',
      '</svg>',
    ].join('\n');

    const first = fixSvg({ file: 'mixed.svg', source: mixed });
    expect(first.changed).toBe(true);
    expect(first.appliedRules).toContain('miter/core/defs-id-collision');
    expect(first.appliedRules).toContain('miter/motion/require-reduced-motion');
    expect(first.source).not.toContain('display: none');
    expect(first.source).not.toContain('visibility: hidden');
    const rmDiags =
      first.report.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/motion/require-reduced-motion',
      ) ?? [];
    expect(rmDiags).toHaveLength(1);
    expect(rmDiags[0]?.evidence['source']).toBe('smil');
    expect(first.source).toMatch(/url\(#m-[0-9a-f]{6}-clip0\)/);
    expect(first.source.indexOf('@media (prefers-reduced-motion: reduce)')).toBeLessThan(
      first.source.indexOf(']]>'),
    );

    const second = fixSvg({ file: 'mixed.svg', source: first.source });
    expect(second.source).toBe(first.source);
    expect(second.changed).toBe(false);
  });

  it('never mutates marching-ants dashed animations or adds pathLength="1"', () => {
    const marchingAnts = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40" data-miter-profile="standalone" role="img">',
      '  <title>Marching ants</title>',
      '  <style>@media (prefers-reduced-motion: reduce) { .motion-only { display: none; } }</style>',
      '  <g class="motion-only">',
      '    <line x1="10" y1="20" x2="110" y2="20" stroke="#EA5444" stroke-width="2" stroke-dasharray="4 8">',
      '      <animate attributeName="stroke-dashoffset" from="12" to="0" dur="1.8s" repeatCount="indefinite"/>',
      '    </line>',
      '  </g>',
      '</svg>',
    ].join('\n');

    const res = fixSvg({ file: 'ants.svg', source: marchingAnts });
    expect(res.changed).toBe(false);
    expect(res.source).toBe(marchingAnts);
    expect(res.source).not.toContain('pathLength=');

    const drawOn = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" data-miter-profile="icon" fill="none" aria-hidden="true" focusable="false">',
      '  <style>',
      '    @keyframes draw { from { stroke-dashoffset: 28; } to { stroke-dashoffset: 0; } }',
      '    .stroke { stroke-dasharray: 28; animation: draw 0.4s ease forwards; }',
      '    @media (prefers-reduced-motion: reduce) { .stroke { animation: none; } }',
      '  </style>',
      '  <path class="stroke" d="M5 13l4 4L19 7" stroke="currentColor" stroke-width="2"/>',
      '</svg>',
    ].join('\n');

    const drawRes = fixSvg({ file: 'draw.svg', source: drawOn });
    expect(drawRes.changed).toBe(false);
    expect(drawRes.source).not.toContain('pathLength=');
    expect(
      drawRes.report.verdicts[0]?.diagnostics.some(
        (d) => d.ruleId === 'miter/motion/require-path-length-one',
      ),
    ).toBe(true);
  });

  it('autofixes require-transform-box only when CSS rule selector is unambiguous', () => {
    const unambiguous = [
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false">',
      '  <style>',
      '    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }',
      '    .arm { animation: spin 1s linear; }',
      '    @media (prefers-reduced-motion: reduce) { .arm { animation: none; } }',
      '  </style>',
      '  <path class="arm" d="M12 4v8" stroke="currentColor"/>',
      '</svg>',
    ].join('\n');

    const fixed = fixSvg({ file: 'arm.svg', source: unambiguous });
    expect(fixed.changed).toBe(true);
    expect(fixed.appliedRules).toContain('miter/motion/require-transform-box');
    expect(fixed.source).toContain('transform-box: fill-box;');
    expect(
      fixed.report.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/motion/require-transform-box',
      ),
    ).toEqual([]);

    const ambiguousList = [
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false">',
      '  <style>',
      '    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }',
      '    .a, .b { animation: spin 1s linear; }',
      '    .b { transform-box: view-box; }',
      '    @media (prefers-reduced-motion: reduce) { .a, .b { animation: none; } }',
      '  </style>',
      '  <path class="a" d="M12 4v8" stroke="currentColor"/>',
      '  <path class="b" d="M8 12h8" stroke="currentColor"/>',
      '</svg>',
    ].join('\n');

    const skipped = fixSvg({ file: 'amb.svg', source: ambiguousList });
    expect(skipped.changed).toBe(false);
    expect(skipped.source).toBe(ambiguousList);
    expect(skipped.appliedRules).not.toContain('miter/motion/require-transform-box');
    expect(
      skipped.report.verdicts[0]?.diagnostics.some(
        (d) => d.ruleId === 'miter/motion/require-transform-box',
      ),
    ).toBe(true);
  });

  it('adds vector-effect="non-scaling-stroke" directly on each stroked shape in diagram profile, never on <g> or <svg>', () => {
    const svg = [
      '<svg viewBox="0 0 240 120" data-miter-profile="diagram" role="img">',
      '  <title>Boxes</title>',
      '  <g stroke="currentColor" stroke-width="2">',
      '    <rect x="16" y="16" width="80" height="40" fill="var(--surface)"/>',
      '    <path d="M96 36h48" fill="none"/>',
      '    <rect x="144" y="16" width="80" height="40" stroke="none" fill="var(--surface)"/>',
      '  </g>',
      '</svg>',
    ].join('\n');

    const fixed = fixSvg({ file: 'diag.svg', source: svg });
    expect(fixed.changed).toBe(true);
    expect(fixed.appliedRules).toContain('miter/diagram/non-scaling-stroke');
    expect(fixed.source).not.toMatch(/<svg[^>]*vector-effect=/);
    expect(fixed.source).not.toMatch(/<g[^>]*vector-effect=/);
    expect(fixed.source).toMatch(/<rect x="16"[^>]*vector-effect="non-scaling-stroke"/);
    expect(fixed.source).toMatch(/<path d="M96 36h48"[^>]*vector-effect="non-scaling-stroke"/);
    expect(fixed.source).not.toMatch(/<rect x="144"[^>]*vector-effect=/);
    expect(
      fixed.report.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/diagram/non-scaling-stroke',
      ),
    ).toEqual([]);

    const checkRes = checkStatic([{ file: 'diag.svg', source: fixed.source }]);
    expect(
      checkRes.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/diagram/non-scaling-stroke',
      ),
    ).toEqual([]);
  });

  it('scopes root-attached selectors (svg.spin, svg>path) cleanly and stays idempotent', () => {
    const cases = [
      '<svg class="spin" viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false"><style>@keyframes f { from { opacity: 0.4; } to { opacity: 1; } } svg.spin { animation: f 0.5s ease; }</style><circle cx="12" cy="12" r="4" fill="currentColor"/></svg>',
      '<svg viewBox="0 0 24 24" data-miter-profile="icon" aria-hidden="true" focusable="false"><style>@keyframes f { from { opacity: 0.4; } to { opacity: 1; } } svg>path { animation: f 0.5s ease; }</style><path d="M4 12h16" stroke="currentColor"/></svg>',
    ];
    for (const source of cases) {
      const first = fixSvg({ file: 'root-sel.svg', source });
      expect(first.changed).toBe(true);
      expect(
        first.report.verdicts[0]?.diagnostics.filter(
          (d) => d.ruleId === 'miter/motion/require-reduced-motion',
        ),
      ).toEqual([]);
      const second = fixSvg({ file: 'root-sel.svg', source: first.source });
      expect(second.source).toBe(first.source);
      expect(second.changed).toBe(false);
    }
  });

  it('preserves positive viewBox and width/height dimensions that would round down to 0', () => {
    const svg =
      '<svg viewBox="0 0 0.001 0.001" width="0.004" height="0.004" aria-hidden="true" focusable="false"><circle cx="0.0005" cy="0.0005" r="0.0002" fill="currentColor"/></svg>';
    const fixed = fixSvg({ file: 'tiny.svg', source: svg });
    expect(fixed.source).toContain('viewBox="0 0 0.001 0.001"');
    expect(fixed.source).toContain('width="0.004"');
    expect(fixed.source).toContain('height="0.004"');
    expect(
      fixed.report.verdicts[0]?.diagnostics.filter(
        (d) => d.ruleId === 'miter/core/require-viewbox',
      ),
    ).toEqual([]);
  });
});
