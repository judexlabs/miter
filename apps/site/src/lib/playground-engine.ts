import { getCatalog } from '@judexlabs/miter-core/catalog';
import type { Diagnostic, SkippedRule } from '@judexlabs/miter-core/diagnostics';
import { checkStatic, type FatalParseError } from '@judexlabs/miter-core/engine';
import { type FixResult, fixSvg } from '@judexlabs/miter-core/fixer';
import { type ParsedSvg, parseSvg } from '@judexlabs/miter-core/parser';
import { resolveProfile } from '@judexlabs/miter-core/profile';
import type { MiterProfile, ProfileSource } from '@judexlabs/miter-core/types';
import {
  type AnalyzedProbe,
  evaluateRenderedProbe,
  getMountMode,
  probeSvgDocument,
} from '@judexlabs/miter-renderer/browser';

export interface PlaygroundStaticResult {
  readonly ok: boolean;
  readonly parsed: ParsedSvg | null;
  readonly profile: MiterProfile;
  readonly profileSource: ProfileSource;
  readonly mountMode: 'web' | 'standalone';
  readonly fatal: FatalParseError | null;
  readonly diagnostics: readonly Diagnostic[];
  readonly skipped: readonly SkippedRule[];
  readonly staticRulesChecked: number;
  readonly autofixableCount: number;
}

export interface PlaygroundRenderedResult {
  readonly probe: AnalyzedProbe | null;
  readonly diagnostics: readonly Diagnostic[];
  readonly ranRuleIds: readonly string[];
  readonly skippedRules: readonly SkippedRule[];
}

export function runPlaygroundStatic(
  source: string,
  profileOverride: MiterProfile | 'auto' = 'auto',
): PlaygroundStaticResult {
  const flagProfile = profileOverride === 'auto' ? undefined : profileOverride;
  const trimmed = source.trim();
  const catalog = getCatalog();

  if (trimmed.length === 0) {
    const profile: MiterProfile = flagProfile ?? 'illustration';
    return {
      ok: false,
      parsed: null,
      profile,
      profileSource: flagProfile ? 'flag' : 'inferred',
      mountMode: getMountMode(profile),
      fatal: {
        code: 'MTR-PARSE-001',
        message: 'Input is empty. Paste or select an inline <svg> document.',
        file: 'playground.svg',
      },
      diagnostics: [],
      skipped: [],
      staticRulesChecked: 0,
      autofixableCount: 0,
    };
  }

  const parsedResult = parseSvg(source, 'playground.svg');
  const report = checkStatic([{ file: 'playground.svg', source }], { flagProfile });
  const verdict = report.verdicts[0];
  const resolved = parsedResult.ok ? resolveProfile(parsedResult, { flagProfile }) : null;
  const profile: MiterProfile = resolved?.profile ?? verdict?.profile ?? flagProfile ?? 'diagram';
  const profileSource: ProfileSource = resolved?.source ?? verdict?.profileSource ?? 'inferred';
  const diagnostics = verdict?.diagnostics ?? [];
  const staticRulesChecked = catalog.filter(
    (rule) => rule.layer === 'static' && rule.profiles.includes(profile),
  ).length;

  return {
    ok: parsedResult.ok && report.fatal.length === 0,
    parsed: parsedResult.ok ? parsedResult : null,
    profile,
    profileSource,
    mountMode: getMountMode(profile),
    fatal: report.fatal[0] ?? null,
    diagnostics,
    skipped: verdict?.skipped ?? [],
    staticRulesChecked,
    autofixableCount: diagnostics.filter((d) => d.autofixable).length,
  };
}

export function applyPlaygroundFix(
  source: string,
  profileOverride: MiterProfile | 'auto' = 'auto',
): FixResult {
  const flagProfile = profileOverride === 'auto' ? undefined : profileOverride;
  return fixSvg({ file: 'playground.svg', source }, { flagProfile });
}

export function runPlaygroundRendered(
  doc: Document,
  staticResult: PlaygroundStaticResult,
): PlaygroundRenderedResult {
  if (!staticResult.parsed) {
    return {
      probe: null,
      diagnostics: [],
      ranRuleIds: [],
      skippedRules: [],
    };
  }

  try {
    const rawProbe = probeSvgDocument(doc);
    const evaluated = evaluateRenderedProbe({
      parsed: staticResult.parsed,
      profile: staticResult.profile,
      profileSource: staticResult.profileSource,
      rawProbe,
    });
    return {
      probe: evaluated.probe,
      diagnostics: evaluated.diagnostics,
      ranRuleIds: evaluated.ranRuleIds,
      skippedRules: evaluated.skippedRules,
    };
  } catch {
    return {
      probe: null,
      diagnostics: [],
      ranRuleIds: [],
      skippedRules: [],
    };
  }
}
