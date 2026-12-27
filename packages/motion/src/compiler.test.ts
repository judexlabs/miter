import { checkStatic } from '@judexlabs/miter-core/engine';
import { describe, expect, it } from 'vite-plus/test';
import { animateIconNode, animateSvg } from './compiler.js';
import { PRESET_NAMES } from './presets.js';
import type { IconNodeTuple, MotionRecipe } from './types.js';

const BELL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/></svg>`;

const CHECK_NODES: readonly IconNodeTuple[] = [['path', { d: 'M20 6 9 17l-5-5' }]];

function assertIconCompliant(svg: string, label: string): void {
  const report = checkStatic([{ file: `${label}.svg`, source: svg }], {
    flagProfile: 'icon',
  });
  expect(report.fatal, `${label} fatal errors`).toEqual([]);
  const diagnostics = report.verdicts.flatMap((verdict) => verdict.diagnostics);
  expect(
    diagnostics,
    `${label} diagnostics: ${JSON.stringify(diagnostics.map((d) => `${d.ruleId}: ${d.summary}`))}`,
  ).toEqual([]);
}

describe('animateSvg', () => {
  it('compiles all 10 universal presets with 0 errors and 0 warnings under miter icon profile', () => {
    for (const preset of PRESET_NAMES) {
      const result = animateSvg(BELL_SVG, preset, { normalizePrecision: true });
      expect(result.scopeId).toMatch(/^m-[0-9a-f]{6}$/);
      expect(result.fingerprint).toMatch(/^[0-9a-f]{16}$/);
      expect(result.boundParts.length).toBeGreaterThan(0);
      assertIconCompliant(result.svg, `preset-${preset}`);
    }
  });

  it('compiles all 4 trigger modes and custom parentTriggerSelector with 0 errors and 0 warnings', () => {
    const hover = animateSvg(BELL_SVG, 'pop', {
      trigger: 'hover',
      normalizePrecision: true,
      parentTriggerSelector: '.my-btn',
    });
    expect(hover.svg).toContain('.my-btn:hover');
    expect(hover.svg).toContain('[data-state="active"]');
    assertIconCompliant(hover.svg, 'trigger-hover');

    const active = animateSvg(BELL_SVG, 'pop', {
      trigger: 'active',
      normalizePrecision: true,
      parentTriggerSelector: '.my-btn',
    });
    expect(active.svg).not.toContain(':hover');
    expect(active.svg).toContain('[data-state="active"]');
    expect(active.svg).toContain('[aria-pressed="true"]');
    assertIconCompliant(active.svg, 'trigger-active');

    const mount = animateSvg(BELL_SVG, 'pop', {
      trigger: 'mount',
      normalizePrecision: true,
      parentTriggerSelector: '.my-btn',
    });
    assertIconCompliant(mount.svg, 'trigger-mount');

    const ambient = animateSvg(BELL_SVG, 'pop', {
      trigger: 'ambient',
      normalizePrecision: true,
      parentTriggerSelector: '.my-btn',
    });
    expect(ambient.svg).toContain('data-motion="ambient"');
    assertIconCompliant(ambient.svg, 'trigger-ambient');
  });

  it('is idempotent on re-animation and preserves existing author <style> blocks and <title>', () => {
    const withAuthorStyle = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" role="img" fill="none" stroke="currentColor"><title>Bell</title><style>.author-accent { stroke-width: 2; }</style><path d="M10.27 21a2 2 0 0 0 3.46 0"/><path d="M3.26 15.33A1 1 0 0 0 4 17h16"/></svg>`;
    const first = animateSvg(withAuthorStyle, 'pop');
    const second = animateSvg(first.svg, 'shake');

    expect(second.svg).toContain('.author-accent { stroke-width: 2; }');
    expect(second.svg).toContain('<title>Bell</title>');
    expect(second.svg).not.toContain('aria-hidden="true"');
    expect(second.svg.match(/<style data-miter-motion/g)?.length).toBe(1);
    const openSvgTag = second.svg.slice(0, second.svg.indexOf('>'));
    expect(openSvgTag.match(/data-miter-scope="/g)?.length).toBe(1);
    expect(second.svg.match(/<g data-miter-part="root">/g)?.length).toBe(1);
    expect(second.svg).not.toContain(first.scopeId);
    assertIconCompliant(second.svg, 'reanimated');
  });

  it('handles draw keyframes with pathLength="1" and reduced-motion stroke-dashoffset reset', () => {
    const result = animateSvg(BELL_SVG, 'draw', { normalizePrecision: true });
    expect(result.svg).toContain('pathLength="1"');
    expect(result.svg).toContain('stroke-dasharray: 1');
    expect(result.svg).toContain('stroke-dashoffset: 0');
    assertIconCompliant(result.svg, 'draw-keyframes');
  });

  it('rejects unsafe SVGs (<script>, javascript:, event handlers) and malformed roots', () => {
    expect(() => animateSvg('', 'pop')).toThrow();
    expect(() => animateSvg('<div>not svg</div>', 'pop')).toThrow();
    expect(() =>
      animateSvg('<svg viewBox="0 0 24 24"><script>alert(1)</script></svg>', 'pop'),
    ).toThrow();
    expect(() =>
      animateSvg('<svg viewBox="0 0 24 24"><path onclick="alert(1)" d="M0 0h1"/></svg>', 'pop'),
    ).toThrow();
    expect(() =>
      animateSvg(
        '<svg viewBox="0 0 24 24"><a href="javascript:alert(1)"><path d="M0 0h1"/></a></svg>',
        'pop',
      ),
    ).toThrow();
  });

  it('rejects out-of-range index targets, mismatched tag assertions, and missing named parts', () => {
    const badIndex: MotionRecipe = {
      version: 1,
      id: 'test/bad-index',
      archetype: 'semantic',
      durationMs: 300,
      tracks: [
        {
          part: 'missing',
          target: { kind: 'index', index: 5 },
          keyframes: [
            { at: 0, opacity: 0.5 },
            { at: 1, opacity: 1 },
          ],
        },
      ],
    };
    expect(() => animateSvg(BELL_SVG, badIndex)).toThrow(/index/i);

    const badTag: MotionRecipe = {
      ...badIndex,
      tracks: [
        {
          part: 'wrong-tag',
          target: { kind: 'index', index: 0, tag: 'circle' },
          keyframes: [
            { at: 0, opacity: 0.5 },
            { at: 1, opacity: 1 },
          ],
        },
      ],
    };
    expect(() => animateSvg(BELL_SVG, badTag)).toThrow(/circle/i);

    const missingPart: MotionRecipe = {
      ...badIndex,
      tracks: [
        {
          part: 'absent',
          target: { kind: 'part', name: 'clapper' },
          keyframes: [
            { at: 0, opacity: 0.5 },
            { at: 1, opacity: 1 },
          ],
        },
      ],
    };
    expect(() => animateSvg(BELL_SVG, missingPart)).toThrow(/clapper/i);
  });

  it('supports animateIconNode directly and resolves named part targets', () => {
    const result = animateIconNode(CHECK_NODES, 'draw', { size: 20, strokeWidth: 2 });
    expect(result.svg).toContain('width="20"');
    expect(result.svg).toContain('pathLength="1"');
    assertIconCompliant(result.svg, 'icon-node-draw');

    const withPart = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path data-miter-part="lid" d="M3 6h18"/></svg>`;
    const partRecipe: MotionRecipe = {
      version: 1,
      id: 'test/part',
      archetype: 'swing',
      durationMs: 300,
      tracks: [
        {
          part: 'lid',
          target: { kind: 'part', name: 'lid' },
          origin: { x: 0.1, y: 0.5 },
          keyframes: [
            { at: 0, rotate: 0 },
            { at: 0.5, rotate: -10 },
            { at: 1, rotate: 0 },
          ],
        },
      ],
    };
    const partResult = animateSvg(withPart, partRecipe);
    expect(partResult.boundParts).toEqual([{ part: 'lid', elementIndices: [0] }]);
    assertIconCompliant(partResult.svg, 'named-part');
  });
});
