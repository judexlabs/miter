import { EASING_TOKENS } from './easing.js';
import type {
  MotionArchetype,
  MotionEasing,
  MotionEasingToken,
  MotionKeyframe,
  MotionTarget,
  MotionTrack,
  MotionTrigger,
  PrimitiveTag,
  RecipeValidationResult,
  TransformOrigin,
  TransformOriginKeyword,
} from './types.js';

const KEBAB_ID_RE = /^[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)*$/;
const PART_NAME_RE = /^[a-z0-9][a-z0-9_-]*$/;

const ARCHETYPES = new Set<MotionArchetype>([
  'swing',
  'draw',
  'nudge',
  'rotate',
  'pop',
  'semantic',
  'ambient',
]);

const TRIGGERS = new Set<MotionTrigger>(['hover', 'active', 'mount', 'ambient']);

const PRIMITIVE_TAGS = new Set<PrimitiveTag>([
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
]);

const ORIGIN_KEYWORDS = new Set<TransformOriginKeyword>([
  'center',
  'top',
  'bottom',
  'left',
  'right',
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
]);

const ALLOWED_KEYFRAME_KEYS = new Set([
  'at',
  'rotate',
  'translateX',
  'translateY',
  'scale',
  'scaleX',
  'scaleY',
  'skewX',
  'skewY',
  'opacity',
  'draw',
  'ease',
]);

const FILL_MODES = new Set<'none' | 'forwards' | 'both'>(['none', 'forwards', 'both']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function formatUnknown(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return JSON.stringify(value) ?? String(typeof value);
}

function parseEasing(value: unknown, path: string, errors: string[]): MotionEasing | null {
  if (typeof value === 'string') {
    if (!(value in EASING_TOKENS)) {
      errors.push(`${path}: unknown easing token "${value}".`);
      return null;
    }
    return value as MotionEasingToken;
  }
  if (!isRecord(value)) {
    errors.push(`${path}: expected easing token string or object.`);
    return null;
  }
  const type = value['type'];
  if (type === 'cubic-bezier') {
    const arr = value['value'];
    if (!Array.isArray(arr) || arr.length !== 4 || !arr.every(isFiniteNumber)) {
      errors.push(`${path}.value: expected 4 finite numbers.`);
      return null;
    }
    const [x1, y1, x2, y2] = arr as [number, number, number, number];
    if (x1 < 0 || x1 > 1 || x2 < 0 || x2 > 1) {
      errors.push(`${path}.value: x1 and x2 must be in [0, 1].`);
      return null;
    }
    return { type: 'cubic-bezier', value: [x1, y1, x2, y2] };
  }
  if (type === 'spring') {
    const visualDuration = value['visualDuration'];
    const bounce = value['bounce'];
    if (!isFiniteNumber(visualDuration) || visualDuration < 0.05 || visualDuration > 5) {
      errors.push(`${path}.visualDuration: expected seconds in [0.05, 5].`);
      return null;
    }
    if (!isFiniteNumber(bounce) || bounce < -0.99 || bounce > 0.99) {
      errors.push(`${path}.bounce: expected number in [-0.99, 0.99].`);
      return null;
    }
    return { type: 'spring', visualDuration, bounce };
  }
  if (type === 'spring-physics') {
    const stiffness = value['stiffness'];
    const damping = value['damping'];
    const mass = value['mass'];
    if (!isFiniteNumber(stiffness) || stiffness <= 0) {
      errors.push(`${path}.stiffness: expected positive number.`);
      return null;
    }
    if (!isFiniteNumber(damping) || damping <= 0) {
      errors.push(`${path}.damping: expected positive number.`);
      return null;
    }
    if (mass !== undefined && (!isFiniteNumber(mass) || mass <= 0)) {
      errors.push(`${path}.mass: expected positive number.`);
      return null;
    }
    return mass === undefined
      ? { type: 'spring-physics', stiffness, damping }
      : { type: 'spring-physics', stiffness, damping, mass };
  }
  errors.push(`${path}.type: unsupported easing type "${formatUnknown(type)}".`);
  return null;
}

function parseTarget(value: unknown, path: string, errors: string[]): MotionTarget | null {
  if (!isRecord(value)) {
    errors.push(`${path}: expected target object.`);
    return null;
  }
  const kind = value['kind'];
  if (kind === 'root') {
    return { kind: 'root' };
  }
  if (kind === 'index') {
    const idx = value['index'];
    if (!isFiniteNumber(idx) || !Number.isInteger(idx) || idx < 0) {
      errors.push(`${path}.index: expected non-negative integer.`);
      return null;
    }
    const tag = value['tag'];
    if (tag === undefined) {
      return { kind: 'index', index: idx };
    }
    if (typeof tag !== 'string' || !PRIMITIVE_TAGS.has(tag as PrimitiveTag)) {
      errors.push(`${path}.tag: unsupported primitive tag "${formatUnknown(tag)}".`);
      return null;
    }
    return { kind: 'index', index: idx, tag: tag as PrimitiveTag };
  }
  if (kind === 'part') {
    const name = value['name'];
    if (typeof name !== 'string' || !PART_NAME_RE.test(name)) {
      errors.push(`${path}.name: expected kebab/snake part name.`);
      return null;
    }
    return { kind: 'part', name };
  }
  if (kind === 'all') {
    const staggerMs = value['staggerMs'];
    if (staggerMs === undefined) {
      return { kind: 'all' };
    }
    if (!isFiniteNumber(staggerMs) || staggerMs < 0) {
      errors.push(`${path}.staggerMs: expected non-negative number.`);
      return null;
    }
    return { kind: 'all', staggerMs };
  }
  errors.push(`${path}.kind: unsupported target kind "${formatUnknown(kind)}".`);
  return null;
}

function parseOrigin(
  value: unknown,
  transformBox: 'fill-box' | 'view-box',
  path: string,
  errors: string[],
): TransformOrigin | null {
  if (typeof value === 'string') {
    if (!ORIGIN_KEYWORDS.has(value as TransformOriginKeyword)) {
      errors.push(`${path}: unknown origin keyword "${value}".`);
      return null;
    }
    return value as TransformOriginKeyword;
  }
  if (!isRecord(value)) {
    errors.push(`${path}: expected origin keyword or { x, y } object.`);
    return null;
  }
  const x = value['x'];
  const y = value['y'];
  const space = value['space'];
  if (!isFiniteNumber(x) || !isFiniteNumber(y)) {
    errors.push(`${path}: x and y must be finite numbers.`);
    return null;
  }
  if (space === 'viewBox') {
    if (transformBox !== 'view-box') {
      errors.push(`${path}: space "viewBox" requires transformBox: "view-box".`);
      return null;
    }
    return { x, y, space: 'viewBox' };
  }
  if (space !== undefined) {
    errors.push(`${path}.space: expected "viewBox" when provided.`);
    return null;
  }
  if (x < 0 || x > 1 || y < 0 || y > 1) {
    errors.push(`${path}: fill-box origin x and y must be normalized in [0, 1].`);
    return null;
  }
  return { x, y };
}

function readOptionalFinite(
  record: Record<string, unknown>,
  key: string,
  path: string,
  errors: string[],
  bounds?: readonly [number, number],
): number | undefined {
  const raw = record[key];
  if (raw === undefined) return undefined;
  if (!isFiniteNumber(raw)) {
    errors.push(`${path}.${key}: expected finite number.`);
    return undefined;
  }
  if (bounds && (raw < bounds[0] || raw > bounds[1])) {
    errors.push(`${path}.${key}: expected number in [${bounds[0]}, ${bounds[1]}].`);
    return undefined;
  }
  return raw;
}

function parseKeyframe(value: unknown, path: string, errors: string[]): MotionKeyframe | null {
  if (!isRecord(value)) {
    errors.push(`${path}: expected keyframe object.`);
    return null;
  }
  const startErrs = errors.length;
  for (const key of Object.keys(value)) {
    if (!ALLOWED_KEYFRAME_KEYS.has(key)) {
      errors.push(
        `${path}.${key}: disallowed keyframe property (only compositor-safe transforms, opacity, and draw are allowed).`,
      );
    }
  }
  const at = value['at'];
  if (!isFiniteNumber(at) || at < 0 || at > 1) {
    errors.push(`${path}.at: expected number in [0, 1].`);
  }
  const rotate = readOptionalFinite(value, 'rotate', path, errors);
  const translateX = readOptionalFinite(value, 'translateX', path, errors);
  const translateY = readOptionalFinite(value, 'translateY', path, errors);
  const scale = readOptionalFinite(value, 'scale', path, errors);
  const scaleX = readOptionalFinite(value, 'scaleX', path, errors);
  const scaleY = readOptionalFinite(value, 'scaleY', path, errors);
  const skewX = readOptionalFinite(value, 'skewX', path, errors);
  const skewY = readOptionalFinite(value, 'skewY', path, errors);
  const opacity = readOptionalFinite(value, 'opacity', path, errors, [0, 1]);
  const draw = readOptionalFinite(value, 'draw', path, errors, [0, 1]);
  const ease =
    value['ease'] !== undefined
      ? (parseEasing(value['ease'], `${path}.ease`, errors) ?? undefined)
      : undefined;

  if (errors.length > startErrs || !isFiniteNumber(at)) {
    return null;
  }

  return {
    at,
    ...(rotate !== undefined ? { rotate } : {}),
    ...(translateX !== undefined ? { translateX } : {}),
    ...(translateY !== undefined ? { translateY } : {}),
    ...(scale !== undefined ? { scale } : {}),
    ...(scaleX !== undefined ? { scaleX } : {}),
    ...(scaleY !== undefined ? { scaleY } : {}),
    ...(skewX !== undefined ? { skewX } : {}),
    ...(skewY !== undefined ? { skewY } : {}),
    ...(opacity !== undefined ? { opacity } : {}),
    ...(draw !== undefined ? { draw } : {}),
    ...(ease !== undefined ? { ease } : {}),
  };
}

function parseIterations(
  value: unknown,
  trigger: MotionTrigger,
  path: string,
  errors: string[],
): number | 'infinite' | undefined {
  if (value === undefined) return undefined;
  if (value === 'infinite') {
    if (trigger === 'mount') {
      errors.push(`${path}: "infinite" iterations are disallowed when trigger is "mount".`);
      return undefined;
    }
    return 'infinite';
  }
  if (!isFiniteNumber(value) || !Number.isInteger(value) || value < 1) {
    errors.push(`${path}: expected positive integer or "infinite".`);
    return undefined;
  }
  if (trigger === 'mount' && value > 3) {
    errors.push(`${path}: mount trigger allows at most 3 iterations.`);
    return undefined;
  }
  return value;
}

function parseTrack(
  value: unknown,
  trigger: MotionTrigger,
  path: string,
  errors: string[],
): MotionTrack | null {
  if (!isRecord(value)) {
    errors.push(`${path}: expected track object.`);
    return null;
  }
  const startErrs = errors.length;
  const part = value['part'];
  if (typeof part !== 'string' || !PART_NAME_RE.test(part)) {
    errors.push(`${path}.part: expected non-empty kebab/snake part name.`);
  }
  const target = parseTarget(value['target'], `${path}.target`, errors);

  const transformBoxRaw = value['transformBox'];
  let transformBox: 'fill-box' | 'view-box' = 'fill-box';
  if (transformBoxRaw !== undefined) {
    if (transformBoxRaw !== 'fill-box' && transformBoxRaw !== 'view-box') {
      errors.push(`${path}.transformBox: expected "fill-box" or "view-box".`);
    } else {
      transformBox = transformBoxRaw;
    }
  }
  const origin =
    value['origin'] !== undefined
      ? (parseOrigin(value['origin'], transformBox, `${path}.origin`, errors) ?? undefined)
      : undefined;
  const durationMs = value['durationMs'];
  if (durationMs !== undefined && (!isFiniteNumber(durationMs) || durationMs <= 0)) {
    errors.push(`${path}.durationMs: expected positive number.`);
  }
  const delayMs = value['delayMs'];
  if (delayMs !== undefined && (!isFiniteNumber(delayMs) || delayMs < 0)) {
    errors.push(`${path}.delayMs: expected non-negative number.`);
  }
  const ease =
    value['ease'] !== undefined
      ? (parseEasing(value['ease'], `${path}.ease`, errors) ?? undefined)
      : undefined;
  const iterations = parseIterations(value['iterations'], trigger, `${path}.iterations`, errors);
  const fillModeRaw = value['fillMode'];
  let fillMode: 'none' | 'forwards' | 'both' | undefined;
  if (fillModeRaw !== undefined) {
    if (
      typeof fillModeRaw !== 'string' ||
      !FILL_MODES.has(fillModeRaw as 'none' | 'forwards' | 'both')
    ) {
      errors.push(`${path}.fillMode: expected "none", "forwards", or "both".`);
    } else {
      fillMode = fillModeRaw as 'none' | 'forwards' | 'both';
    }
  }

  const rawKeyframes = value['keyframes'];
  const keyframes: MotionKeyframe[] = [];
  if (!Array.isArray(rawKeyframes) || rawKeyframes.length < 2) {
    errors.push(`${path}.keyframes: expected array with at least 2 keyframes.`);
  } else {
    let prevAt = -1;
    for (let i = 0; i < rawKeyframes.length; i += 1) {
      const kf = parseKeyframe(rawKeyframes[i], `${path}.keyframes[${i}]`, errors);
      if (kf !== null) {
        if (kf.at < prevAt) {
          errors.push(
            `${path}.keyframes[${i}].at: keyframes must be monotonically non-decreasing.`,
          );
        }
        prevAt = kf.at;
        keyframes.push(kf);
      }
    }
  }

  if (errors.length > startErrs || typeof part !== 'string' || target === null) {
    return null;
  }

  return {
    part,
    target,
    ...(origin !== undefined ? { origin } : {}),
    ...(transformBoxRaw !== undefined ? { transformBox } : {}),
    ...(isFiniteNumber(durationMs) ? { durationMs } : {}),
    ...(isFiniteNumber(delayMs) ? { delayMs } : {}),
    ...(ease !== undefined ? { ease } : {}),
    ...(iterations !== undefined ? { iterations } : {}),
    ...(fillMode !== undefined ? { fillMode } : {}),
    keyframes,
  };
}

export function validateRecipe(input: unknown): RecipeValidationResult {
  const errors: string[] = [];
  if (!isRecord(input)) {
    return { ok: false, errors: ['recipe: expected object.'] };
  }
  if (input['version'] !== 1) {
    errors.push('version: expected literal 1.');
  }
  const id = input['id'];
  if (typeof id !== 'string' || !KEBAB_ID_RE.test(id)) {
    errors.push('id: expected lowercase kebab-case identifier (optionally namespaced with "/").');
  }
  const archetype = input['archetype'];
  if (typeof archetype !== 'string' || !ARCHETYPES.has(archetype as MotionArchetype)) {
    errors.push(`archetype: unsupported archetype "${formatUnknown(archetype)}".`);
  }
  const description = input['description'];
  if (description !== undefined && typeof description !== 'string') {
    errors.push('description: expected string.');
  }
  const triggerRaw = input['trigger'];
  let trigger: MotionTrigger = 'hover';
  if (triggerRaw !== undefined) {
    if (typeof triggerRaw !== 'string' || !TRIGGERS.has(triggerRaw as MotionTrigger)) {
      errors.push(`trigger: unsupported trigger "${formatUnknown(triggerRaw)}".`);
    } else {
      trigger = triggerRaw as MotionTrigger;
    }
  }
  const durationMs = input['durationMs'];
  if (!isFiniteNumber(durationMs) || durationMs <= 0) {
    errors.push('durationMs: expected positive number.');
  }
  const ease =
    input['ease'] !== undefined
      ? (parseEasing(input['ease'], 'ease', errors) ?? undefined)
      : undefined;
  const iterations = parseIterations(input['iterations'], trigger, 'iterations', errors);

  const rawTracks = input['tracks'];
  const tracks: MotionTrack[] = [];
  if (!Array.isArray(rawTracks) || rawTracks.length === 0) {
    errors.push('tracks: expected non-empty array.');
  } else {
    for (let i = 0; i < rawTracks.length; i += 1) {
      const track = parseTrack(rawTracks[i], trigger, `tracks[${i}]`, errors);
      if (track !== null) tracks.push(track);
    }
  }

  if (
    errors.length > 0 ||
    typeof id !== 'string' ||
    typeof archetype !== 'string' ||
    !isFiniteNumber(durationMs)
  ) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    recipe: {
      version: 1,
      id,
      archetype: archetype as MotionArchetype,
      ...(typeof description === 'string' ? { description } : {}),
      ...(triggerRaw !== undefined ? { trigger } : {}),
      durationMs,
      ...(ease !== undefined ? { ease } : {}),
      ...(iterations !== undefined ? { iterations } : {}),
      tracks,
    },
  };
}
