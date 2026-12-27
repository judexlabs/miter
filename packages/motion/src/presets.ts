import type { MotionRecipe, PresetName } from './types.js';

export const PRESET_NAMES: readonly PresetName[] = [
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
];

const PRESET_RECIPES: Readonly<Record<PresetName, MotionRecipe>> = {
  pop: {
    version: 1,
    id: 'preset/pop',
    archetype: 'pop',
    description: 'Crisp tactile whole-icon scale pop.',
    trigger: 'hover',
    durationMs: 320,
    ease: 'tactile',
    tracks: [
      {
        part: 'root',
        target: { kind: 'root' },
        origin: 'center',
        keyframes: [
          { at: 0, scale: 1 },
          { at: 0.45, scale: 1.08 },
          { at: 0.78, scale: 0.98 },
          { at: 1, scale: 1 },
        ],
      },
    ],
  },
  draw: {
    version: 1,
    id: 'preset/draw',
    archetype: 'draw',
    description: 'Staggered pathLength="1" stroke reveal across icon primitives.',
    trigger: 'hover',
    durationMs: 420,
    ease: 'smooth',
    tracks: [
      {
        part: 'stroke',
        target: { kind: 'all', staggerMs: 45 },
        keyframes: [
          { at: 0, draw: 0, opacity: 0.35 },
          { at: 0.15, draw: 0.05, opacity: 1 },
          { at: 1, draw: 1, opacity: 1 },
        ],
      },
    ],
  },
  'nudge-right': {
    version: 1,
    id: 'preset/nudge-right',
    archetype: 'nudge',
    description: 'Directional micro-nudge to the right.',
    trigger: 'hover',
    durationMs: 300,
    ease: 'snappy',
    tracks: [
      {
        part: 'root',
        target: { kind: 'root' },
        origin: 'center',
        keyframes: [
          { at: 0, translateX: 0 },
          { at: 0.45, translateX: 2 },
          { at: 1, translateX: 0 },
        ],
      },
    ],
  },
  'nudge-left': {
    version: 1,
    id: 'preset/nudge-left',
    archetype: 'nudge',
    description: 'Directional micro-nudge to the left.',
    trigger: 'hover',
    durationMs: 300,
    ease: 'snappy',
    tracks: [
      {
        part: 'root',
        target: { kind: 'root' },
        origin: 'center',
        keyframes: [
          { at: 0, translateX: 0 },
          { at: 0.45, translateX: -2 },
          { at: 1, translateX: 0 },
        ],
      },
    ],
  },
  'nudge-up': {
    version: 1,
    id: 'preset/nudge-up',
    archetype: 'nudge',
    description: 'Directional micro-nudge upward.',
    trigger: 'hover',
    durationMs: 300,
    ease: 'snappy',
    tracks: [
      {
        part: 'root',
        target: { kind: 'root' },
        origin: 'center',
        keyframes: [
          { at: 0, translateY: 0 },
          { at: 0.45, translateY: -2 },
          { at: 1, translateY: 0 },
        ],
      },
    ],
  },
  'nudge-down': {
    version: 1,
    id: 'preset/nudge-down',
    archetype: 'nudge',
    description: 'Directional micro-nudge downward.',
    trigger: 'hover',
    durationMs: 300,
    ease: 'snappy',
    tracks: [
      {
        part: 'root',
        target: { kind: 'root' },
        origin: 'center',
        keyframes: [
          { at: 0, translateY: 0 },
          { at: 0.45, translateY: 2 },
          { at: 1, translateY: 0 },
        ],
      },
    ],
  },
  shake: {
    version: 1,
    id: 'preset/shake',
    archetype: 'swing',
    description: 'Damped attention wiggle around center.',
    trigger: 'hover',
    durationMs: 420,
    ease: 'smooth',
    tracks: [
      {
        part: 'root',
        target: { kind: 'root' },
        origin: 'center',
        keyframes: [
          { at: 0, rotate: 0 },
          { at: 0.25, rotate: -8 },
          { at: 0.55, rotate: 7 },
          { at: 0.8, rotate: -4 },
          { at: 1, rotate: 0 },
        ],
      },
    ],
  },
  stagger: {
    version: 1,
    id: 'preset/stagger',
    archetype: 'semantic',
    description: 'Sequential opacity and subtle rise across all child primitives.',
    trigger: 'hover',
    durationMs: 360,
    ease: 'smooth',
    tracks: [
      {
        part: 'layer',
        target: { kind: 'all', staggerMs: 55 },
        origin: 'center',
        keyframes: [
          { at: 0, opacity: 0.4, translateY: 1.5 },
          { at: 0.6, opacity: 1, translateY: -0.4 },
          { at: 1, opacity: 1, translateY: 0 },
        ],
      },
    ],
  },
  spin: {
    version: 1,
    id: 'preset/spin',
    archetype: 'rotate',
    description: 'Single 360-degree precision rotation around center.',
    trigger: 'hover',
    durationMs: 520,
    ease: 'smooth',
    tracks: [
      {
        part: 'root',
        target: { kind: 'root' },
        origin: 'center',
        keyframes: [
          { at: 0, rotate: 0 },
          { at: 1, rotate: 360 },
        ],
      },
    ],
  },
  pulse: {
    version: 1,
    id: 'preset/pulse',
    archetype: 'pop',
    description: 'Subtle opacity and micro-scale pulse.',
    trigger: 'hover',
    durationMs: 440,
    ease: 'ease-in-out',
    tracks: [
      {
        part: 'root',
        target: { kind: 'root' },
        origin: 'center',
        keyframes: [
          { at: 0, opacity: 1, scale: 1 },
          { at: 0.5, opacity: 0.72, scale: 1.06 },
          { at: 1, opacity: 1, scale: 1 },
        ],
      },
    ],
  },
};

export function getPresetRecipe(name: PresetName): MotionRecipe {
  const recipe = PRESET_RECIPES[name];
  if (!recipe) {
    throw new Error(`Unknown motion preset "${String(name)}".`);
  }
  return recipe;
}
