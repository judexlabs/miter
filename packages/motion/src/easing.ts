import type { CompiledEasing, MotionEasing, MotionEasingToken } from './types.js';

const SPRING_SAMPLE_COUNT = 21;
const MIN_SETTLE_MS = 150;
const MAX_SETTLE_MS = 2000;
const SETTLE_THRESHOLD = 0.002;
const MAX_SIM_SECONDS = 4;

export const EASING_TOKENS: Readonly<
  Record<
    MotionEasingToken,
    | { readonly type: 'cubic-bezier'; readonly value: readonly [number, number, number, number] }
    | { readonly type: 'linear' }
    | { readonly type: 'spring'; readonly visualDuration: number; readonly bounce: number }
  >
> = {
  snappy: { type: 'spring', visualDuration: 0.18, bounce: 0.06 },
  tactile: { type: 'spring', visualDuration: 0.22, bounce: 0.16 },
  smooth: { type: 'cubic-bezier', value: [0.16, 1, 0.3, 1] },
  'ease-out': { type: 'cubic-bezier', value: [0, 0, 0.2, 1] },
  'ease-in-out': { type: 'cubic-bezier', value: [0.4, 0, 0.2, 1] },
  linear: { type: 'linear' },
};

function round3(value: number): number {
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function formatStop(value: number): string {
  const rounded = round3(value);
  return String(rounded);
}

interface SpringState {
  readonly position: number;
  readonly velocity: number;
}

function evaluateSpring(t: number, omega0: number, zeta: number): SpringState {
  if (t <= 0) {
    return { position: 0, velocity: 0 };
  }

  if (Math.abs(zeta - 1) < 1e-4) {
    const exp = Math.exp(-omega0 * t);
    const position = 1 - (1 + omega0 * t) * exp;
    const velocity = omega0 * omega0 * t * exp;
    return { position, velocity };
  }

  if (zeta < 1) {
    const damped = omega0 * Math.sqrt(1 - zeta * zeta);
    const exp = Math.exp(-zeta * omega0 * t);
    const cos = Math.cos(damped * t);
    const sin = Math.sin(damped * t);
    const k = (zeta * omega0) / damped;
    const position = 1 - exp * (cos + k * sin);
    const velocity = exp * ((omega0 * omega0) / damped) * sin;
    return { position, velocity };
  }

  const root = omega0 * Math.sqrt(zeta * zeta - 1);
  const r1 = -zeta * omega0 + root;
  const r2 = -zeta * omega0 - root;
  const denom = r2 - r1;
  const c1 = r2 / denom;
  const c2 = -r1 / denom;
  const e1 = Math.exp(r1 * t);
  const e2 = Math.exp(r2 * t);
  const position = 1 - (c1 * e1 + c2 * e2);
  const velocity = -(c1 * r1 * e1 + c2 * r2 * e2);
  return { position, velocity };
}

function findSettlingSeconds(omega0: number, zeta: number): number {
  const step = 0.005;
  let lastOutside = MIN_SETTLE_MS / 1000;
  for (let t = step; t <= MAX_SIM_SECONDS; t += step) {
    const state = evaluateSpring(t, omega0, zeta);
    const normalizedVelocity = Math.abs(state.velocity) / Math.max(omega0, 1);
    if (
      Math.abs(1 - state.position) >= SETTLE_THRESHOLD ||
      normalizedVelocity >= SETTLE_THRESHOLD
    ) {
      lastOutside = t;
    }
  }
  const rawMs = Math.round(lastOutside * 1000);
  return Math.max(MIN_SETTLE_MS, Math.min(MAX_SETTLE_MS, rawMs)) / 1000;
}

function synthesizeLinearSpring(omega0: number, zeta: number): CompiledEasing {
  const settleSeconds = findSettlingSeconds(omega0, zeta);
  const stops: string[] = [];

  for (let i = 0; i < SPRING_SAMPLE_COUNT; i += 1) {
    if (i === 0) {
      stops.push('0');
    } else if (i === SPRING_SAMPLE_COUNT - 1) {
      stops.push('1');
    } else {
      const t = (i / (SPRING_SAMPLE_COUNT - 1)) * settleSeconds;
      const state = evaluateSpring(t, omega0, zeta);
      stops.push(formatStop(state.position));
    }
  }

  return {
    timingFunction: `linear(${stops.join(', ')})`,
    settlingDurationMs: Math.round(settleSeconds * 1000),
  };
}

export function compileEasingToCss(easing: MotionEasing): CompiledEasing {
  if (typeof easing === 'string') {
    const token = EASING_TOKENS[easing];
    if (token.type === 'linear') {
      return { timingFunction: 'linear' };
    }
    if (token.type === 'cubic-bezier') {
      return { timingFunction: `cubic-bezier(${token.value.join(', ')})` };
    }
    const clampedBounce = Math.max(-0.99, Math.min(0.99, token.bounce));
    const zeta = clampedBounce >= 0 ? Math.max(0.05, 1 - clampedBounce) : 1 / (1 + clampedBounce);
    const omega0 = Math.PI / Math.max(0.05, token.visualDuration);
    return synthesizeLinearSpring(omega0, zeta);
  }

  if (easing.type === 'cubic-bezier') {
    return { timingFunction: `cubic-bezier(${easing.value.join(', ')})` };
  }

  if (easing.type === 'spring') {
    const clampedBounce = Math.max(-0.99, Math.min(0.99, easing.bounce));
    const zeta = clampedBounce >= 0 ? Math.max(0.05, 1 - clampedBounce) : 1 / (1 + clampedBounce);
    const omega0 = Math.PI / Math.max(0.05, easing.visualDuration);
    return synthesizeLinearSpring(omega0, zeta);
  }

  const mass = Math.max(0.01, easing.mass ?? 1);
  const stiffness = Math.max(1, easing.stiffness);
  const damping = Math.max(0.1, easing.damping);
  const omega0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  return synthesizeLinearSpring(omega0, zeta);
}
