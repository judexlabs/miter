import { getCatalogRule } from './catalog.js';
import type { Diagnostic, FileVerdict } from './diagnostics.js';
import { parseSvg } from './parser.js';
import { resolveProfile } from './profile.js';
import { getRuleOverride } from './rules/helpers.js';
import { STATIC_RULES, type StaticRule, type StaticRuleContext } from './rules/registry.js';
import type { MiterConfig, MiterProfile, SvgInput } from './types.js';

export interface FatalParseError {
  code: 'MTR-PARSE-001' | 'MTR-ENV-001';
  message: string;
  file: string;
}

export interface StaticCheckOptions {
  flagProfile?: MiterProfile;
  config?: MiterConfig;
  rules?: readonly StaticRule[];
}

export interface StaticCheckReport {
  verdicts: FileVerdict[];
  fatal: FatalParseError[];
  summary: {
    errors: number;
    warnings: number;
    infos: number;
  };
}

const DEFAULT_CONFIG: MiterConfig = {
  profiles: {},
  rules: {},
  ignore: [],
};

function compareDiagnostics(a: Diagnostic, b: Diagnostic): number {
  if (a.location.line !== b.location.line) {
    return a.location.line - b.location.line;
  }
  if (a.location.column !== b.location.column) {
    return a.location.column - b.location.column;
  }
  return a.ruleId.localeCompare(b.ruleId);
}

function applySeverityOverride(
  diagnostics: readonly Diagnostic[],
  overrideSeverity: 'warn' | 'error' | undefined,
): Diagnostic[] {
  if (!overrideSeverity) {
    return [...diagnostics];
  }
  return diagnostics.map((diag) => ({
    ...diag,
    severity: overrideSeverity,
  }));
}

export function checkStatic(
  inputs: readonly SvgInput[],
  options?: StaticCheckOptions,
): StaticCheckReport {
  const config = options?.config ?? DEFAULT_CONFIG;
  const rules = options?.rules ?? STATIC_RULES;
  const verdicts: FileVerdict[] = [];
  const verdictByFile = new Map<string, FileVerdict>();
  const fatal: FatalParseError[] = [];
  const entries: Array<{ ctx: StaticRuleContext; verdict: FileVerdict }> = [];

  for (const input of inputs) {
    const parsed = parseSvg(input.source, input.file);
    if (!parsed.ok) {
      fatal.push(parsed.fatal);
      const verdict: FileVerdict = {
        file: input.file,
        profile: options?.flagProfile ?? 'illustration',
        profileSource: options?.flagProfile ? 'flag' : 'inferred',
        diagnostics: [],
        skipped: [],
        fatal: {
          code: parsed.fatal.code,
          message: parsed.fatal.message,
        },
      };
      verdicts.push(verdict);
      continue;
    }

    const resolved = resolveProfile(parsed, {
      flagProfile: options?.flagProfile,
      config,
    });
    const verdict: FileVerdict = {
      file: input.file,
      profile: resolved.profile,
      profileSource: resolved.source,
      diagnostics: [],
      skipped: [],
    };
    verdicts.push(verdict);
    if (!verdictByFile.has(input.file)) {
      verdictByFile.set(input.file, verdict);
    }
    entries.push({
      ctx: {
        parsed,
        profile: resolved.profile,
        profileSource: resolved.source,
        config,
      },
      verdict,
    });
  }

  for (const rule of rules) {
    const meta = getCatalogRule(rule.id);
    const override = getRuleOverride(config, rule.id);
    const overrideSeverity = override.severity;
    const batchContexts: StaticRuleContext[] = [];

    for (const { ctx, verdict } of entries) {
      if (overrideSeverity === 'off') {
        verdict.skipped.push({
          ruleId: rule.id,
          layer: meta?.layer ?? 'static',
          reason: 'RULE_DISABLED',
        });
        continue;
      }

      if (meta && !meta.profiles.includes(ctx.profile)) {
        verdict.skipped.push({
          ruleId: rule.id,
          layer: meta.layer,
          reason: 'PROFILE_EXCLUDED',
        });
        continue;
      }

      const fileDiagnostics = applySeverityOverride(rule.checkFile(ctx), overrideSeverity);
      verdict.diagnostics.push(...fileDiagnostics);
      batchContexts.push(ctx);
    }

    if (rule.checkBatch && batchContexts.length > 0 && overrideSeverity !== 'off') {
      const batchDiagnostics = applySeverityOverride(
        rule.checkBatch(batchContexts),
        overrideSeverity,
      );
      for (const diag of batchDiagnostics) {
        const verdict = verdictByFile.get(diag.file);
        if (verdict) {
          verdict.diagnostics.push(diag);
        }
      }
    }
  }

  let errors = 0;
  let warnings = 0;
  let infos = 0;
  for (const verdict of verdicts) {
    verdict.diagnostics.sort(compareDiagnostics);
    for (const diag of verdict.diagnostics) {
      if (diag.severity === 'error') {
        errors += 1;
      } else if (diag.severity === 'warn') {
        warnings += 1;
      } else {
        infos += 1;
      }
    }
  }

  return {
    verdicts,
    fatal,
    summary: { errors, warnings, infos },
  };
}
