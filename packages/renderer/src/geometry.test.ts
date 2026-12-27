import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';
import { discoverChrome } from './chrome-discovery.js';
import { checkRendered } from './geometry.js';
import { inspectSvg } from './inspect.js';
import { ChromeUnavailableError, createBrowserSession } from './session.js';
import type { BrowserSession } from './types.js';

const FIXTURES_ROOT = path.resolve(import.meta.dirname, '../../../specs/fixtures/diagram');
const RENDERED_RULE_SLUGS = [
  'viewbox-clipping',
  'text-bbox-overflow',
  'element-collision',
  'edge-crosses-text',
] as const;

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const hasChrome = discoverChrome().found;

function withEnv(name: string, value: string | undefined, fn: () => Promise<void>): Promise<void> {
  const prev = process.env[name];
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
  return fn().finally(() => {
    if (prev === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = prev;
    }
  });
}

describe('checkRendered chrome unavailability', () => {
  it('returns skipped with CHROME_UNAVAILABLE when explicit chromePath is invalid', async () => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20"/></svg>';
    const report = await checkRendered([{ file: 'icon.svg', source: svg }], {
      chromePath: '/nonexistent/miter-missing-chrome',
    });

    expect(report.status).toBe('skipped');
    expect(report.skipReason).toBe('CHROME_UNAVAILABLE');
    expect(report.diagnostics).toEqual([]);
    expect(report.skippedRules.map((item) => item.ruleId).sort()).toEqual([
      'miter/diagram/edge-crosses-text',
      'miter/diagram/element-collision',
      'miter/diagram/text-bbox-overflow',
      'miter/diagram/viewbox-clipping',
    ]);
    for (const skipped of report.skippedRules) {
      expect(skipped.layer).toBe('rendered');
      expect(skipped.reason).toBe('CHROME_UNAVAILABLE');
    }
  });

  it('returns skipped with CHROME_UNAVAILABLE when MITER_CHROME_PATH is invalid', async () => {
    await withEnv('MITER_CHROME_PATH', '/nonexistent/miter-env-missing-chrome', async () => {
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20"/></svg>';
      const report = await checkRendered([{ file: 'icon.svg', source: svg }]);
      expect(report.status).toBe('skipped');
      expect(report.skipReason).toBe('CHROME_UNAVAILABLE');
      expect(report.diagnostics).toEqual([]);
      expect(report.skippedRules).toHaveLength(4);
    });
  });

  it('rejects inspectSvg with ChromeUnavailableError when chromePath is invalid', async () => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20"/></svg>';
    await expect(
      inspectSvg(
        { file: 'icon.svg', source: svg },
        { chromePath: '/nonexistent/miter-missing-chrome' },
      ),
    ).rejects.toBeInstanceOf(ChromeUnavailableError);
  });

  it('returns empty ran report without launching Chrome when given zero inputs', async () => {
    const report = await checkRendered([], { chromePath: '/nonexistent/miter-unused' });
    expect(report).toEqual({
      status: 'ran',
      diagnostics: [],
      skippedRules: [],
    });
  });
});

describe.skipIf(!hasChrome)('rendered geometry rules (Chrome)', () => {
  let sharedSession: BrowserSession | undefined;

  const getSharedSession = (): BrowserSession => {
    if (!sharedSession) {
      throw new Error('Shared browser session was not initialized.');
    }
    return sharedSession;
  };

  beforeAll(async () => {
    sharedSession = await createBrowserSession();
  });

  afterAll(async () => {
    const session = sharedSession;
    sharedSession = undefined;
    if (session) {
      await session.close();
    }
  });

  it('normalizes scaled viewBox and nested CTM without false-positive clipping', async () => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="48" height="48" data-miter-profile="icon"><g transform="translate(4, 4) scale(0.5)"><rect id="inner" x="0" y="0" width="20" height="20"/></g></svg>';
    const session = getSharedSession();
    const report = await checkRendered([{ file: 'scaled.svg', source: svg }], { session });
    expect(report.status).toBe('ran');
    expect(report.diagnostics.filter((d) => d.ruleId === 'miter/diagram/viewbox-clipping')).toEqual(
      [],
    );

    const inspected = await inspectSvg({ file: 'scaled.svg', source: svg }, { session });
    expect(inspected.viewBox).toEqual({ x: 0, y: 0, width: 24, height: 24 });
    const rect = inspected.elements.find((el) => el.id === 'inner');
    expect(rect).toBeDefined();
    expect(rect?.bbox.x).toBeCloseTo(4, 2);
    expect(rect?.bbox.y).toBeCloseTo(4, 2);
    expect(rect?.bbox.width).toBeCloseTo(10, 2);
    expect(rect?.bbox.height).toBeCloseTo(10, 2);
  });

  it('passes all pass*.svg and flags all fail*.svg rendered diagram fixtures', async () => {
    const inputs: Array<{
      ruleId: string;
      kind: 'pass' | 'fail';
      file: string;
      source: string;
    }> = [];

    for (const slug of RENDERED_RULE_SLUGS) {
      const dir = path.join(FIXTURES_ROOT, slug);
      const files = fs
        .readdirSync(dir)
        .filter(
          (name) => name.endsWith('.svg') && (name.startsWith('pass') || name.startsWith('fail')),
        )
        .sort();
      expect(files.some((name) => name.startsWith('pass'))).toBe(true);
      expect(files.some((name) => name.startsWith('fail'))).toBe(true);
      for (const name of files) {
        const fullPath = path.join(dir, name);
        inputs.push({
          ruleId: `miter/diagram/${slug}`,
          kind: name.startsWith('pass') ? 'pass' : 'fail',
          file: path.posix.join(slug, name),
          source: fs.readFileSync(fullPath, 'utf8'),
        });
      }
    }

    const report = await checkRendered(
      inputs.map(({ file, source }) => ({ file, source })),
      { session: getSharedSession() },
    );
    expect(report.status).toBe('ran');

    const passFixtures = inputs.filter((fixture) => fixture.kind === 'pass');
    const failFixtures = inputs.filter((fixture) => fixture.kind === 'fail');

    for (const fixture of passFixtures) {
      const matches = report.diagnostics.filter(
        (diag) => diag.file === fixture.file && diag.ruleId === fixture.ruleId,
      );
      expect(matches, `Expected 0 diagnostics for ${fixture.file}`).toHaveLength(0);
    }

    for (const fixture of failFixtures) {
      const matches = report.diagnostics.filter(
        (diag) => diag.file === fixture.file && diag.ruleId === fixture.ruleId,
      );
      expect(
        matches.length,
        `Expected >= 1 diagnostic for ${fixture.file} (${fixture.ruleId})`,
      ).toBeGreaterThanOrEqual(1);
      const first = matches[0];
      expect(first?.why.length).toBeGreaterThan(0);
      expect(first?.fix.length).toBeGreaterThan(0);
      expect(first?.doNot.length).toBeGreaterThan(0);
      expect(first?.location.line).toBeGreaterThanOrEqual(1);
      expect(first?.location.column).toBeGreaterThanOrEqual(1);
    }
  });

  it('respects data-miter-ignore, clipPath/mask exemptions, and data-miter-role semantics', async () => {
    const ignoredClip = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" data-miter-profile="diagram">',
      '  <rect x="80" y="10" width="60" height="40" data-miter-ignore/>',
      '  <g data-miter-ignore="true"><rect x="-30" y="10" width="50" height="40"/></g>',
      '</svg>',
    ].join('\n');

    const maskedAndClipped = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" data-miter-profile="diagram">',
      '  <defs>',
      '    <clipPath id="vp-clip"><rect x="0" y="0" width="100" height="100"/></clipPath>',
      '    <mask id="vp-mask"><rect x="0" y="0" width="100" height="100" fill="white"/></mask>',
      '  </defs>',
      '  <rect x="80" y="10" width="60" height="30" clip-path="url(#vp-clip)"/>',
      '  <rect x="80" y="50" width="60" height="30" mask="url(#vp-mask)"/>',
      '</svg>',
    ].join('\n');

    const rolesAndBackdrop = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" data-miter-profile="diagram">',
      '  <defs><pattern id="dots" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="1"/></pattern></defs>',
      '  <rect x="0" y="0" width="320" height="120" data-miter-role="bg" fill="white"/>',
      '  <rect x="10" y="10" width="120" height="60" data-miter-role="decor" fill="white"/>',
      '  <rect x="20" y="20" width="80" height="40" fill="url(#dots)"/>',
      '  <rect x="20" y="20" width="80" height="40" data-miter-role="node" fill="white"/>',
      '  <text x="60" y="44" text-anchor="middle" font-size="12">OK</text>',
      '  <path data-miter-role="edge" d="M120 60L142 60" stroke="black" stroke-width="2" fill="none"/>',
      '  <rect x="116" y="46" width="32" height="24" data-miter-role="backdrop" fill="white"/>',
      '  <text x="132" y="62" text-anchor="middle" font-size="12">HI</text>',
      '  <path data-miter-role="edge" d="M200 60L218 60" stroke="black" stroke-width="2" fill="none"/>',
      '  <text x="209" y="64" text-anchor="middle" font-size="12">HIT</text>',
      '</svg>',
    ].join('\n');

    const nodeRoleCollision = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 120" data-miter-profile="diagram">',
      '  <rect x="16" y="20" width="120" height="64" data-miter-role="node" fill="white"/>',
      '  <rect x="96" y="20" width="120" height="64" data-miter-role="node" fill="white"/>',
      '</svg>',
    ].join('\n');

    const report = await checkRendered(
      [
        { file: 'ignored.svg', source: ignoredClip },
        { file: 'clipped.svg', source: maskedAndClipped },
        { file: 'roles.svg', source: rolesAndBackdrop },
        { file: 'node-collision.svg', source: nodeRoleCollision },
      ],
      { session: getSharedSession() },
    );

    expect(report.status).toBe('ran');
    expect(report.diagnostics.filter((d) => d.file === 'ignored.svg')).toHaveLength(0);
    expect(report.diagnostics.filter((d) => d.file === 'clipped.svg')).toHaveLength(0);

    const roleDiags = report.diagnostics.filter((d) => d.file === 'roles.svg');
    expect(roleDiags.filter((d) => d.ruleId === 'miter/diagram/element-collision')).toHaveLength(0);
    expect(roleDiags.filter((d) => d.ruleId === 'miter/diagram/text-bbox-overflow')).toHaveLength(
      0,
    );
    const edgeDiags = roleDiags.filter((d) => d.ruleId === 'miter/diagram/edge-crosses-text');
    expect(edgeDiags).toHaveLength(1);
    expect(edgeDiags[0]?.location.selector).toContain('text');

    expect(
      report.diagnostics.filter(
        (d) => d.file === 'node-collision.svg' && d.ruleId === 'miter/diagram/element-collision',
      ),
    ).toHaveLength(1);
  });

  it('honors standalone profile mounting and rule config overrides', async () => {
    const standaloneSvg = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" data-miter-profile="standalone">',
      '  <rect x="16" y="16" width="168" height="68" fill="#ffffff" stroke="#000000"/>',
      '  <rect x="32" y="24" width="80" height="48" fill="#eeeeee"/>',
      '  <text x="100" y="54" text-anchor="middle" font-family="sans-serif" font-size="14">Standalone</text>',
      '</svg>',
    ].join('\n');

    const report = await checkRendered([{ file: 'banner.svg', source: standaloneSvg }], {
      session: getSharedSession(),
      config: {
        profiles: {},
        rules: {
          'miter/diagram/viewbox-clipping': 'off',
        },
        ignore: [],
      },
    });

    expect(report.status).toBe('ran');
    expect(
      report.skippedRules.some(
        (item) =>
          item.ruleId === 'miter/diagram/viewbox-clipping' && item.reason === 'RULE_DISABLED',
      ),
    ).toBe(true);
    expect(
      report.diagnostics.filter((d) => d.ruleId === 'miter/diagram/element-collision'),
    ).toHaveLength(0);
  });

  it('handles opaque vs transparent intervening rects, tight padding, and ignored labels', async () => {
    const backdropContrast = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" data-miter-profile="diagram">',
      '  <path data-miter-role="edge" d="M20 40L100 40" stroke="black" stroke-width="2" fill="none"/>',
      '  <rect x="30" y="24" width="60" height="30" fill="white"/>',
      '  <text x="60" y="44" text-anchor="middle" font-size="12">SAFE</text>',
      '  <path data-miter-role="edge" d="M180 40L260 40" stroke="black" stroke-width="2" fill="none"/>',
      '  <rect x="190" y="24" width="60" height="30" fill="rgba(255,255,255,0.5)"/>',
      '  <text x="220" y="44" text-anchor="middle" font-size="12">WARN</text>',
      '  <rect x="20" y="76" width="80" height="16" fill="none" stroke="black"/>',
      '  <text x="60" y="88" text-anchor="middle" font-size="14">Tight</text>',
      '  <rect x="160" y="76" width="80" height="16" fill="none" stroke="black"/>',
      '  <text x="200" y="88" text-anchor="middle" font-size="14" data-miter-ignore>Skip</text>',
      '</svg>',
    ].join('\n');

    const negativeOrigin = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 100 100" data-miter-profile="icon">',
      '  <rect x="-15" y="-15" width="90" height="90" fill="currentColor"/>',
      '</svg>',
    ].join('\n');

    const report = await checkRendered(
      [
        { file: 'heuristics.svg', source: backdropContrast },
        { file: 'neg-origin.svg', source: negativeOrigin },
      ],
      { session: getSharedSession() },
    );

    expect(report.status).toBe('ran');
    const hDiags = report.diagnostics.filter((d) => d.file === 'heuristics.svg');
    expect(hDiags.filter((d) => d.ruleId === 'miter/diagram/edge-crosses-text')).toHaveLength(1);
    expect(hDiags.filter((d) => d.ruleId === 'miter/diagram/text-bbox-overflow')).toHaveLength(1);
    expect(
      report.diagnostics.filter(
        (d) => d.file === 'neg-origin.svg' && d.ruleId === 'miter/diagram/viewbox-clipping',
      ),
    ).toHaveLength(0);
  });

  it('uses computed CSS fill and skips unpainted placeholders while auditing opacity: 0 shapes', async () => {
    const cssFillSvg = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" data-miter-profile="diagram">',
      '  <style>.css-fill { fill: white; }</style>',
      '  <path data-miter-role="edge" d="M20 40L120 40" stroke="black" stroke-width="2" fill="none"/>',
      '  <rect class="css-fill" x="36" y="24" width="68" height="32" fill="none"/>',
      '  <text x="70" y="44" text-anchor="middle" font-size="12">CSS</text>',
      '  <rect class="css-fill" x="150" y="24" width="52" height="24" fill="none"/>',
      '  <text x="176" y="40" text-anchor="middle" font-size="12">Overflowing Label</text>',
      '  <path class="css-fill" d="M250 20L300 20L300 60L250 60Z" fill="none" stroke="black" stroke-width="2"/>',
      '  <text x="275" y="21" text-anchor="middle" font-size="12">Top</text>',
      '</svg>',
    ].join('\n');

    const invisiblePlaceholderSvg = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 120" data-miter-profile="diagram">',
      '  <rect x="24" y="24" width="120" height="72" fill="white" stroke="black"/>',
      '  <rect id="hit-bounds" x="100" y="24" width="200" height="72" fill="none" stroke="none"/>',
      '  <text x="84" y="64" text-anchor="middle" font-size="12" fill="none" stroke="none">Ghost</text>',
      '</svg>',
    ].join('\n');

    const fadeInOpacityZeroSvg = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 120" data-miter-profile="diagram">',
      '  <rect x="24" y="24" width="120" height="72" fill="white" stroke="black"/>',
      '  <rect id="fade-in" x="100" y="24" width="180" height="72" fill="white" stroke="black" style="opacity: 0"/>',
      '</svg>',
    ].join('\n');

    const report = await checkRendered(
      [
        { file: 'css-fill.svg', source: cssFillSvg },
        { file: 'placeholder.svg', source: invisiblePlaceholderSvg },
        { file: 'fade-in.svg', source: fadeInOpacityZeroSvg },
      ],
      { session: getSharedSession() },
    );

    expect(report.status).toBe('ran');

    const cssDiags = report.diagnostics.filter((d) => d.file === 'css-fill.svg');
    expect(cssDiags.filter((d) => d.ruleId === 'miter/diagram/edge-crosses-text')).toHaveLength(0);
    expect(cssDiags.filter((d) => d.ruleId === 'miter/diagram/text-bbox-overflow')).toHaveLength(1);

    expect(report.diagnostics.filter((d) => d.file === 'placeholder.svg')).toHaveLength(0);

    const fadeDiags = report.diagnostics.filter((d) => d.file === 'fade-in.svg');
    expect(fadeDiags.filter((d) => d.ruleId === 'miter/diagram/viewbox-clipping')).toHaveLength(1);
    expect(fadeDiags.filter((d) => d.ruleId === 'miter/diagram/element-collision')).toHaveLength(1);
  });

  it('inspectSvg returns viewBox, element bboxes, defsIds, resolvedFonts, and PNG bytes', async () => {
    const svg = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 120" data-miter-profile="diagram">',
      '  <defs>',
      '    <linearGradient id="bg-grad"><stop offset="0" stop-color="#fff"/></linearGradient>',
      '    <clipPath id="card-clip"><rect x="0" y="0" width="240" height="120"/></clipPath>',
      '  </defs>',
      '  <rect id="card" x="24" y="24" width="192" height="72" fill="url(#bg-grad)"/>',
      '  <text id="label" x="120" y="65" text-anchor="middle" font-family="Arial, sans-serif" font-size="14">Hello</text>',
      '</svg>',
    ].join('\n');

    const withoutPng = await inspectSvg(
      { file: 'card.svg', source: svg },
      { session: getSharedSession() },
    );
    expect(withoutPng.profile).toBe('diagram');
    expect(withoutPng.profileSource).toBe('attribute');
    expect(withoutPng.viewBox).toEqual({ x: 0, y: 0, width: 240, height: 120 });
    expect(withoutPng.defsIds).toEqual(['bg-grad', 'card-clip']);
    expect(withoutPng.resolvedFonts.length).toBeGreaterThan(0);
    expect(withoutPng.png).toBeUndefined();

    const card = withoutPng.elements.find((el) => el.id === 'card');
    expect(card?.bbox.x).toBeCloseTo(24, 1);
    expect(card?.bbox.y).toBeCloseTo(24, 1);
    expect(card?.bbox.width).toBeCloseTo(192, 1);
    expect(card?.bbox.height).toBeCloseTo(72, 1);

    const label = withoutPng.elements.find((el) => el.id === 'label');
    expect(label?.parentBox).toBeDefined();
    expect(label?.padding).toBeDefined();
    expect(label?.padding?.left).toBeGreaterThan(2);

    const withPng = await inspectSvg(
      { file: 'card.svg', source: svg },
      { renderPng: true, session: getSharedSession() },
    );
    expect(withPng.png).toBeInstanceOf(Buffer);
    expect(withPng.png?.byteLength ?? 0).toBeGreaterThan(8);
    expect(withPng.png?.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true);
  });
});
