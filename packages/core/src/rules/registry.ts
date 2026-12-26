import { COLOR_RULES } from './core/color.js';
import { DEFS_RULES } from './core/defs.js';
import { PERF_A11Y_RULES } from './core/perf-a11y.js';
import { SECURITY_RULES } from './core/security.js';
import { STRUCTURE_RULES } from './core/structure.js';
import type { StaticRule, StaticRuleContext } from './types.js';

export type { StaticRule, StaticRuleContext };

export const STATIC_RULES: readonly StaticRule[] = [
  ...STRUCTURE_RULES,
  ...COLOR_RULES,
  ...DEFS_RULES,
  ...PERF_A11Y_RULES,
  ...SECURITY_RULES,
];
