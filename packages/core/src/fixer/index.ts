import { getCatalogRule } from '../catalog.js';
import { checkStatic, type FatalParseError, type StaticCheckReport } from '../engine.js';
import { parseSvg } from '../parser.js';
import { resolveProfile } from '../profile.js';
import { getRuleOverride } from '../rules/helpers.js';
import type { StaticRule, StaticRuleContext } from '../rules/types.js';
import type { MiterConfig, MiterProfile, SvgInput } from '../types.js';
import { computeHash6, scanTagSpans } from './edits.js';
import { fixDefsIdCollision } from './defs-hash.js';
import {
  fixNonScalingStroke,
  fixRequireReducedMotion,
  fixRequireTransformBox,
} from './motion-fix.js';
import { fixCoordinatePrecision, fixRequireViewBox } from './viewbox-precision.js';

export interface FixOptions {
  flagProfile?: MiterProfile;
  config?: MiterConfig;
  rules?: readonly StaticRule[];
}

export interface FixResult {
  source: string;
  changed: boolean;
  appliedRules: string[];
  report: StaticCheckReport;
  fatal?: FatalParseError;
}

const DEFAULT_CONFIG: MiterConfig = {
  profiles: {},
  rules: {},
  ignore: [],
};

function isRuleEnabled(config: MiterConfig, profile: MiterProfile, ruleId: string): boolean {
  if (getRuleOverride(config, ruleId).severity === 'off') {
    return false;
  }
  const meta = getCatalogRule(ruleId);
  return meta ? meta.profiles.includes(profile) : true;
}

function buildContext(
  source: string,
  file: string,
  config: MiterConfig,
  flagProfile: MiterProfile | undefined,
): StaticRuleContext | null {
  const parsed = parseSvg(source, file);
  if (!parsed.ok) {
    return null;
  }
  const resolved = resolveProfile(parsed, { flagProfile, config });
  return {
    parsed,
    profile: resolved.profile,
    profileSource: resolved.source,
    config,
  };
}

export function fixSvg(input: SvgInput, options?: FixOptions): FixResult {
  const config = options?.config ?? DEFAULT_CONFIG;
  const checkOptions = {
    flagProfile: options?.flagProfile,
    config,
    rules: options?.rules,
  };

  const initialParsed = parseSvg(input.source, input.file);
  if (!initialParsed.ok) {
    return {
      source: input.source,
      changed: false,
      appliedRules: [],
      report: checkStatic([input], checkOptions),
      fatal: initialParsed.fatal,
    };
  }

  const hash6 = computeHash6(input.file, input.source);
  const precisionDecimals =
    getRuleOverride(config, 'miter/core/coordinate-precision').decimals ?? 2;

  let current = input.source;
  const appliedRules: string[] = [];

  const passes: Array<{
    ruleId: string;
    run: (ctx: StaticRuleContext) => string | null;
  }> = [
    {
      ruleId: 'miter/core/require-viewbox',
      run: (ctx) => fixRequireViewBox(ctx.parsed, scanTagSpans(ctx.parsed.source)),
    },
    {
      ruleId: 'miter/core/coordinate-precision',
      run: (ctx) =>
        fixCoordinatePrecision(ctx.parsed, scanTagSpans(ctx.parsed.source), precisionDecimals),
    },
    {
      ruleId: 'miter/core/defs-id-collision',
      run: (ctx) => fixDefsIdCollision(ctx.parsed, scanTagSpans(ctx.parsed.source), hash6),
    },
    {
      ruleId: 'miter/motion/require-transform-box',
      run: (ctx) => fixRequireTransformBox(ctx),
    },
    {
      ruleId: 'miter/motion/require-reduced-motion',
      run: (ctx) => fixRequireReducedMotion(ctx, scanTagSpans(ctx.parsed.source), hash6),
    },
    {
      ruleId: 'miter/diagram/non-scaling-stroke',
      run: (ctx) => fixNonScalingStroke(ctx, scanTagSpans(ctx.parsed.source)),
    },
  ];

  for (const pass of passes) {
    const ctx = buildContext(current, input.file, config, options?.flagProfile);
    if (!ctx) {
      break;
    }
    if (!isRuleEnabled(config, ctx.profile, pass.ruleId)) {
      continue;
    }
    const next = pass.run(ctx);
    if (next !== null && next !== current) {
      current = next;
      appliedRules.push(pass.ruleId);
    }
  }

  return {
    source: current,
    changed: current !== input.source,
    appliedRules,
    report: checkStatic([{ file: input.file, source: current }], checkOptions),
  };
}
