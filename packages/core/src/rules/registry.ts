import { COLOR_RULES } from './core/color.js';
import { DEFS_RULES } from './core/defs.js';
import { PERF_A11Y_RULES } from './core/perf-a11y.js';
import { SECURITY_RULES } from './core/security.js';
import { STRUCTURE_RULES } from './core/structure.js';
import { NON_SCALING_STROKE_RULE } from './diagram/non-scaling-stroke.js';
import { INFINITE_LOOP_RULE } from './motion/infinite-loop.js';
import { LAYOUT_ANIM_RULE } from './motion/layout-anim.js';
import { PATH_LENGTH_RULE } from './motion/path-length.js';
import { REDUCED_MOTION_RULE } from './motion/reduced-motion.js';
import { TRANSFORM_BOX_RULE } from './motion/transform-box.js';
import type { StaticRule, StaticRuleContext } from './types.js';

export type { StaticRule, StaticRuleContext };

export const STATIC_RULES: readonly StaticRule[] = [
  ...STRUCTURE_RULES,
  ...COLOR_RULES,
  ...DEFS_RULES,
  ...PERF_A11Y_RULES,
  ...SECURITY_RULES,
  TRANSFORM_BOX_RULE,
  PATH_LENGTH_RULE,
  LAYOUT_ANIM_RULE,
  INFINITE_LOOP_RULE,
  REDUCED_MOTION_RULE,
  NON_SCALING_STROKE_RULE,
];
