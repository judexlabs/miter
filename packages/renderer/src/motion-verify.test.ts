import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';
import { discoverChrome } from './chrome-discovery.js';
import { verifyMotionSvg } from './motion-verify.js';
import { createBrowserSession } from './session.js';
import type { BrowserSession } from './types.js';

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const detectedChrome = discoverChrome();

const VALID_POP_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" data-miter-scope="m-111111" aria-hidden="true" focusable="false">
<style data-miter-motion="">
  svg[data-miter-scope="m-111111"] [data-miter-part="root"] { transform-box: fill-box; transform-origin: center; }
  @keyframes m-111111-pop {
    0% { transform: scale(1); }
    50% { transform: scale(1.08); }
    100% { transform: scale(1); }
  }
  svg[data-miter-scope="m-111111"][data-state="active"] [data-miter-part="root"] {
    transform-box: fill-box;
    animation: m-111111-pop 320ms ease-out 0ms 1 both;
  }
  @media (prefers-reduced-motion: reduce) {
    svg[data-miter-scope="m-111111"] [data-miter-part="root"],
    svg[data-miter-scope="m-111111"][data-state="active"] [data-miter-part="root"] {
      animation: none; transition: none;
    }
  }
</style>
<g data-miter-part="root"><path d="M5 12h14"/></g>
</svg>`;

const VALID_DRAW_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" data-miter-scope="m-222222" aria-hidden="true" focusable="false">
<style data-miter-motion="">
  svg[data-miter-scope="m-222222"] [data-miter-part="stroke-0"] { stroke-dasharray: 1; stroke-dashoffset: 0; }
  @keyframes m-222222-draw {
    0% { stroke-dashoffset: 1; }
    100% { stroke-dashoffset: 0; }
  }
  svg[data-miter-scope="m-222222"][data-state="active"] [data-miter-part="stroke-0"] {
    animation: m-222222-draw 400ms linear 0ms 1 both;
  }
</style>
<path data-miter-part="stroke-0" pathLength="1" d="M20 6 9 17l-5-5"/>
</svg>`;

const STATIC_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/></svg>`;

const CLIPPING_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" data-miter-scope="m-333333" aria-hidden="true" focusable="false">
<style data-miter-motion="">
  svg[data-miter-scope="m-333333"] [data-miter-part="arrow"] { transform-box: fill-box; transform-origin: center; }
  @keyframes m-333333-clip {
    0% { transform: translate(0px, 0px); }
    50% { transform: translate(12px, 0px); }
    100% { transform: translate(0px, 0px); }
  }
  svg[data-miter-scope="m-333333"][data-state="active"] [data-miter-part="arrow"] {
    transform-box: fill-box;
    animation: m-333333-clip 320ms linear 0ms 1 both;
  }
</style>
<path data-miter-part="arrow" d="M6 12h12"/>
</svg>`;

const NOOP_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" data-miter-scope="m-444444" aria-hidden="true" focusable="false">
<style data-miter-motion="">
  @keyframes m-444444-noop {
    0% { opacity: 1; }
    100% { opacity: 1; }
  }
  svg[data-miter-scope="m-444444"][data-state="active"] [data-miter-part="line"] {
    animation: m-444444-noop 300ms linear 0ms 1 both;
  }
</style>
<path data-miter-part="line" d="M6 12h12"/>
</svg>`;

describe.skipIf(!detectedChrome.found)('verifyMotionSvg (Chrome)', () => {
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

  it('passes valid pop animation and renders PNG filmstrip', async () => {
    const report = await verifyMotionSvg(
      { file: 'pop.svg', source: VALID_POP_SVG },
      { renderFilmstrip: true, frames: 5, session: getSharedSession() },
    );
    expect(report.ok, JSON.stringify(report.diagnostics)).toBe(true);
    expect(report.animationCount).toBe(1);
    expect(report.totalDurationMs).toBe(320);
    expect(report.frames).toHaveLength(5);
    expect(report.diagnostics).toEqual([]);
    expect(report.filmstripPng).toBeDefined();
    expect(report.filmstripPng?.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);
  });

  it('passes valid stroke draw animation with dashoffset delta', async () => {
    const report = await verifyMotionSvg(
      { file: 'draw.svg', source: VALID_DRAW_SVG },
      { session: getSharedSession() },
    );
    expect(report.ok, JSON.stringify(report.diagnostics)).toBe(true);
    expect(report.diagnostics).toEqual([]);
  });

  it('reports MTR-MOTION-001 when SVG has zero active animations', async () => {
    const report = await verifyMotionSvg(
      { file: 'static.svg', source: STATIC_SVG },
      { session: getSharedSession() },
    );
    expect(report.ok).toBe(false);
    expect(report.diagnostics.map((d) => d.code)).toContain('MTR-MOTION-001');
  });

  it('reports MTR-MOTION-002 when an icon clips outside viewBox mid-motion', async () => {
    const report = await verifyMotionSvg(
      { file: 'clip.svg', source: CLIPPING_SVG },
      { session: getSharedSession() },
    );
    expect(report.ok).toBe(false);
    const clipping = report.diagnostics.filter((d) => d.code === 'MTR-MOTION-002');
    expect(clipping.length).toBeGreaterThan(0);
    expect(clipping[0]?.frameRatio).toBe(0.5);
  });

  it('reports MTR-MOTION-003 when an animation causes no measurable change', async () => {
    const report = await verifyMotionSvg(
      { file: 'noop.svg', source: NOOP_SVG },
      { session: getSharedSession() },
    );
    expect(report.ok).toBe(false);
    expect(report.diagnostics.map((d) => d.code)).toContain('MTR-MOTION-003');
  });
});
