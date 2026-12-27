import { describe, expect, it } from 'vite-plus/test';
import { compileEasingToCss } from './easing.js';

function parseLinearStops(timingFunction: string): number[] {
  const match = /^linear\((.+)\)$/.exec(timingFunction);
  if (!match?.[1]) {
    throw new Error(`Expected linear(...) timing function, got: ${timingFunction}`);
  }
  return match[1].split(',').map((token) => Number.parseFloat(token.trim()));
}

describe('compileEasingToCss', () => {
  it('synthesizes a CSS linear(...) spring with overshoot and settling duration for tactile token', () => {
    const compiled = compileEasingToCss('tactile');
    expect(compiled.timingFunction).toMatch(/^linear\(.+\)$/);
    expect(compiled.settlingDurationMs).toBeDefined();
    expect(compiled.settlingDurationMs).toBeGreaterThanOrEqual(200);
    expect(compiled.settlingDurationMs).toBeLessThanOrEqual(1200);

    const stops = parseLinearStops(compiled.timingFunction);
    expect(stops.length).toBeGreaterThanOrEqual(20);
    expect(stops.length).toBeLessThanOrEqual(24);
    expect(stops[0]).toBe(0);
    expect(stops[stops.length - 1]).toBe(1);
    expect(Math.max(...stops)).toBeGreaterThan(1);
  });

  it('synthesizes a CSS linear(...) spring for snappy token with less overshoot than tactile', () => {
    const snappy = compileEasingToCss('snappy');
    const tactile = compileEasingToCss('tactile');
    const snappyStops = parseLinearStops(snappy.timingFunction);
    const tactileStops = parseLinearStops(tactile.timingFunction);
    expect(snappyStops[0]).toBe(0);
    expect(snappyStops[snappyStops.length - 1]).toBe(1);
    expect(Math.max(...snappyStops)).toBeLessThan(Math.max(...tactileStops));
    expect(snappy.settlingDurationMs).toBeDefined();
    expect(snappy.settlingDurationMs).toBeGreaterThanOrEqual(150);
  });

  it('returns exact cubic-bezier and keyword easings without settlingDurationMs', () => {
    expect(compileEasingToCss('smooth')).toEqual({
      timingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
    });
    expect(compileEasingToCss('ease-out')).toEqual({
      timingFunction: 'cubic-bezier(0, 0, 0.2, 1)',
    });
    expect(compileEasingToCss('ease-in-out')).toEqual({
      timingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
    });
    expect(compileEasingToCss('linear')).toEqual({
      timingFunction: 'linear',
    });
    expect(
      compileEasingToCss({
        type: 'cubic-bezier',
        value: [0.25, 0.1, 0.25, 1],
      }),
    ).toEqual({
      timingFunction: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
    });
  });

  it('supports critically damped, overdamped, and spring-physics definitions', () => {
    const critical = compileEasingToCss({ type: 'spring', visualDuration: 0.3, bounce: 0 });
    const criticalStops = parseLinearStops(critical.timingFunction);
    expect(criticalStops[0]).toBe(0);
    expect(criticalStops[criticalStops.length - 1]).toBe(1);
    expect(Math.max(...criticalStops)).toBeLessThanOrEqual(1.005);

    const overdamped = compileEasingToCss({ type: 'spring', visualDuration: 0.3, bounce: -0.4 });
    const overdampedStops = parseLinearStops(overdamped.timingFunction);
    expect(overdampedStops[0]).toBe(0);
    expect(overdampedStops[overdampedStops.length - 1]).toBe(1);
    expect(Math.max(...overdampedStops)).toBeLessThanOrEqual(1.001);

    const physics = compileEasingToCss({
      type: 'spring-physics',
      stiffness: 320,
      damping: 20,
      mass: 1,
    });
    const physicsStops = parseLinearStops(physics.timingFunction);
    expect(physicsStops[0]).toBe(0);
    expect(physicsStops[physicsStops.length - 1]).toBe(1);
    expect(physics.settlingDurationMs).toBeGreaterThanOrEqual(150);
    expect(physics.settlingDurationMs).toBeLessThanOrEqual(2000);
  });
});
