import { describe, expect, it } from 'vite-plus/test';
import { BROKEN_PLAYGROUND_SAMPLES } from '@/data/examples';
import { applyPlaygroundFix, runPlaygroundStatic } from './playground-engine';
import { buildSandboxSrcDoc, getRuleDocHref, injectSampleFault } from './playground-sandbox';

describe('playground-engine', () => {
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

  it('returns MTR-PARSE-001 cleanly on empty, truncated, and non-SVG inputs', () => {
    for (const input of ['', '<svg viewBox="0 0 100', '<div>nope</div>']) {
      const result = runPlaygroundStatic(input);
      expect(result.ok).toBe(false);
      expect(result.fatal?.code).toBe('MTR-PARSE-001');
      expect(result.autofixableCount).toBe(0);
    }
  });

  it('isolates standalone mount mode from host OKLCH CSS tokens and flags var(--*) misuse', () => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" data-miter-profile="standalone" role="img"><title>Test</title><rect width="100" height="100" fill="var(--foreground)"/></svg>';
    const result = runPlaygroundStatic(svg, 'standalone');

    expect(result.mountMode).toBe('standalone');
    expect(result.diagnostics.some((d) => d.ruleId === 'miter/core/standalone-camo-safe')).toBe(
      true,
    );

    const standaloneDoc = buildSandboxSrcDoc({
      svg,
      mountMode: 'standalone',
      theme: 'dark',
      reducedMotion: false,
      replayNonce: 1,
    });
    expect(standaloneDoc).not.toContain('--foreground:');
    expect(standaloneDoc).not.toContain('--background:');

    const webDoc = buildSandboxSrcDoc({
      svg,
      mountMode: 'web',
      theme: 'dark',
      reducedMotion: true,
      replayNonce: 2,
    });
    expect(webDoc).toContain('--foreground:');
    expect(webDoc).toContain('animation: none !important');
  });

  it('autofixes broken-icon and broken-diagram samples deterministically', () => {
    const brokenIcon = BROKEN_PLAYGROUND_SAMPLES.find((s) => s.slug === 'broken-icon');
    const brokenDiagram = BROKEN_PLAYGROUND_SAMPLES.find((s) => s.slug === 'broken-diagram');
    expect(brokenIcon).toBeDefined();
    expect(brokenDiagram).toBeDefined();
    if (!brokenIcon || !brokenDiagram) {
      throw new Error('Missing expected broken playground samples');
    }

    const beforeIcon = runPlaygroundStatic(brokenIcon.svg, 'icon');
    const fixedIcon = applyPlaygroundFix(brokenIcon.svg, 'icon');
    expect(fixedIcon.changed).toBe(true);
    expect(fixedIcon.appliedRules).toContain('miter/core/require-viewbox');
    expect(fixedIcon.appliedRules).toContain('miter/motion/require-transform-box');
    expect(fixedIcon.appliedRules).toContain('miter/motion/require-reduced-motion');
    const afterIcon = runPlaygroundStatic(fixedIcon.source, 'icon');
    expect(afterIcon.diagnostics.length).toBeLessThan(beforeIcon.diagnostics.length);

    const fixedDiagram = applyPlaygroundFix(brokenDiagram.svg, 'diagram');
    expect(fixedDiagram.changed).toBe(true);
    expect(fixedDiagram.appliedRules).toContain('miter/core/coordinate-precision');
    expect(fixedDiagram.appliedRules).toContain('miter/diagram/non-scaling-stroke');
  });

  it('injects faults that trigger corresponding real Miter diagnostics', () => {
    const clean = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" data-miter-profile="illustration" role="img">
  <title>Clean</title>
  <rect x="0" y="0" width="100" height="100" fill="var(--card)" />
</svg>`;
    expect(runPlaygroundStatic(clean).diagnostics).toEqual([]);

    const noVb = injectSampleFault(clean, 'remove-viewbox');
    expect(
      runPlaygroundStatic(noVb, 'illustration').diagnostics.some(
        (d) => d.ruleId === 'miter/core/require-viewbox',
      ),
    ).toBe(true);

    const hex = injectSampleFault(clean, 'hardcode-hex');
    expect(
      runPlaygroundStatic(hex, 'illustration').diagnostics.some(
        (d) => d.ruleId === 'miter/core/no-hardcoded-color',
      ),
    ).toBe(true);

    const noRm = injectSampleFault(clean, 'strip-reduced-motion');
    expect(
      runPlaygroundStatic(noRm, 'illustration').diagnostics.some(
        (d) => d.ruleId === 'miter/motion/require-reduced-motion',
      ),
    ).toBe(true);
  });

  it('maps rule IDs to localized rule documentation anchors', () => {
    expect(getRuleDocHref('miter/diagram/text-bbox-overflow', 'zh-cn')).toBe(
      '/zh-cn/docs/rules/diagram#miterdiagramtext-bbox-overflow',
    );
    expect(getRuleDocHref('miter/core/require-viewbox', 'en')).toBe(
      '/docs/rules/core#mitercorerequire-viewbox',
    );
  });
});
