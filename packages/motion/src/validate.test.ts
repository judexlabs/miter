import { describe, expect, it } from 'vite-plus/test';
import { getPresetRecipe, PRESET_NAMES } from './presets.js';
import type { MotionRecipe } from './types.js';
import { validateRecipe } from './validate.js';

function makeBaseRecipe(): MotionRecipe {
  return {
    version: 1,
    id: 'test/sample',
    archetype: 'pop',
    durationMs: 320,
    trigger: 'hover',
    tracks: [
      {
        part: 'icon',
        target: { kind: 'root' },
        keyframes: [
          { at: 0, scale: 1 },
          { at: 0.5, scale: 1.08 },
          { at: 1, scale: 1 },
        ],
      },
    ],
  };
}

describe('validateRecipe', () => {
  it('accepts all 10 built-in universal presets', () => {
    expect(PRESET_NAMES).toEqual([
      'pop',
      'draw',
      'nudge-right',
      'nudge-left',
      'nudge-up',
      'nudge-down',
      'shake',
      'stagger',
      'spin',
      'pulse',
    ]);
    for (const name of PRESET_NAMES) {
      const recipe = getPresetRecipe(name);
      const result = validateRecipe(recipe);
      expect(result.ok, `preset "${name}" should be valid: ${JSON.stringify(result)}`).toBe(true);
    }
  });

  it('rejects disallowed layout and presentation properties inside keyframes', () => {
    const forbidden = [
      'd',
      'width',
      'height',
      'x',
      'y',
      'cx',
      'cy',
      'r',
      'rx',
      'ry',
      'fontSize',
      'font-size',
      'fill',
      'stroke',
    ];
    for (const prop of forbidden) {
      const base = makeBaseRecipe();
      const bad = {
        ...base,
        tracks: [
          {
            ...base.tracks[0],
            keyframes: [
              { at: 0, [prop]: 10 },
              { at: 1, [prop]: 20 },
            ],
          },
        ],
      };
      const result = validateRecipe(bad);
      expect(result.ok, `property "${prop}" should be rejected`).toBe(false);
    }
  });

  it('rejects mount trigger with infinite iterations or iterations > 3', () => {
    const infiniteMount = {
      ...makeBaseRecipe(),
      trigger: 'mount',
      iterations: 'infinite',
    };
    expect(validateRecipe(infiniteMount).ok).toBe(false);

    const tooManyMount = {
      ...makeBaseRecipe(),
      trigger: 'mount',
      iterations: 4,
    };
    expect(validateRecipe(tooManyMount).ok).toBe(false);

    const trackInfiniteMount = {
      ...makeBaseRecipe(),
      trigger: 'mount',
      tracks: [
        {
          ...makeBaseRecipe().tracks[0],
          iterations: 'infinite',
        },
      ],
    };
    expect(validateRecipe(trackInfiniteMount).ok).toBe(false);
  });

  it('rejects viewBox-space origin unless transformBox is view-box', () => {
    const base = makeBaseRecipe();
    const invalidOrigin = {
      ...base,
      tracks: [
        {
          ...base.tracks[0],
          origin: { x: 12, y: 12, space: 'viewBox' },
          transformBox: 'fill-box',
        },
      ],
    };
    expect(validateRecipe(invalidOrigin).ok).toBe(false);

    const implicitFillBox = {
      ...base,
      tracks: [
        {
          ...base.tracks[0],
          origin: { x: 12, y: 12, space: 'viewBox' },
        },
      ],
    };
    expect(validateRecipe(implicitFillBox).ok).toBe(false);

    const validViewBox = {
      ...base,
      tracks: [
        {
          ...base.tracks[0],
          origin: { x: 12, y: 12, space: 'viewBox' },
          transformBox: 'view-box',
        },
      ],
    };
    expect(validateRecipe(validViewBox).ok).toBe(true);
  });

  it('rejects non-monotonic keyframes, out-of-range draw/opacity, negative index, and invalid metadata', () => {
    const base = makeBaseRecipe();
    expect(validateRecipe({ ...base, version: 2 }).ok).toBe(false);
    expect(validateRecipe({ ...base, id: 'Bad ID!' }).ok).toBe(false);
    expect(validateRecipe({ ...base, durationMs: 0 }).ok).toBe(false);
    expect(validateRecipe({ ...base, tracks: [] }).ok).toBe(false);

    expect(
      validateRecipe({
        ...base,
        tracks: [
          {
            ...base.tracks[0],
            keyframes: [
              { at: 0, opacity: 0 },
              { at: 0.6, opacity: 1 },
              { at: 0.4, opacity: 1 },
              { at: 1, opacity: 1 },
            ],
          },
        ],
      }).ok,
    ).toBe(false);

    expect(
      validateRecipe({
        ...base,
        tracks: [
          {
            ...base.tracks[0],
            keyframes: [
              { at: 0, draw: 0 },
              { at: 1, draw: 1.5 },
            ],
          },
        ],
      }).ok,
    ).toBe(false);

    expect(
      validateRecipe({
        ...base,
        tracks: [
          {
            ...base.tracks[0],
            keyframes: [
              { at: 0, opacity: -0.1 },
              { at: 1, opacity: 1 },
            ],
          },
        ],
      }).ok,
    ).toBe(false);

    expect(
      validateRecipe({
        ...base,
        tracks: [
          {
            ...base.tracks[0],
            target: { kind: 'index', index: -1 },
          },
        ],
      }).ok,
    ).toBe(false);

    expect(
      validateRecipe({
        ...base,
        tracks: [
          {
            ...base.tracks[0],
            origin: { x: 1.2, y: 0.5 },
          },
        ],
      }).ok,
    ).toBe(false);
  });
});
