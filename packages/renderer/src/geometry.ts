import { getCatalog, getCatalogRule } from '@judexlabs/miter-core/catalog';
import type { Diagnostic, SkippedRule } from '@judexlabs/miter-core/diagnostics';
import { type ParsedSvg, parseSvg } from '@judexlabs/miter-core/parser';
import { resolveProfile } from '@judexlabs/miter-core/profile';
import type {
  MiterConfig,
  MiterProfile,
  ProfileSource,
  SvgInput,
} from '@judexlabs/miter-core/types';
import { evaluateRenderedProbe, RENDERED_RULE_IDS } from './evaluate-probe.js';
import { getMountMode } from './probe-analysis.js';
import { buildProbeExpression } from './probe-script.js';
import type { ProbeRawResult } from './probe-types.js';
import { ChromeUnavailableError, createBrowserSession } from './session.js';
import type { BrowserSession } from './types.js';

const DEFAULT_CONFIG: MiterConfig = {
  profiles: {},
  rules: {},
  ignore: [],
};

export interface RenderedCheckOptions {
  flagProfile?: MiterProfile;
  config?: MiterConfig;
  chromePath?: string;
  session?: BrowserSession;
  includeStrokeInViewBox?: boolean;
  idleTimeoutMs?: number;
  launchTimeoutMs?: number;
  commandTimeoutMs?: number;
}

export interface RenderedCheckReport {
  status: 'ran' | 'skipped';
  skipReason?: 'CHROME_UNAVAILABLE';
  chromeProbed?: boolean;
  diagnostics: Diagnostic[];
  skippedRules: SkippedRule[];
}

interface ParsedEntry {
  parsed: ParsedSvg;
  profile: MiterProfile;
  profileSource: ProfileSource;
}

function getOverrideSeverity(
  config: MiterConfig,
  ruleId: string,
): 'off' | 'warn' | 'error' | undefined {
  const entry = config.rules[ruleId];
  if (!entry) return undefined;
  return typeof entry === 'string' ? entry : entry.severity;
}

function buildChromeUnavailableReport(message: string): RenderedCheckReport {
  const catalogIds = getCatalog()
    .filter((rule) => rule.layer === 'rendered')
    .map((rule) => rule.id);
  const ruleIds = catalogIds.length > 0 ? catalogIds : [...RENDERED_RULE_IDS];

  return {
    status: 'skipped',
    skipReason: 'CHROME_UNAVAILABLE',
    diagnostics: [],
    skippedRules: ruleIds.map((ruleId) => ({
      ruleId,
      layer: 'rendered',
      reason: 'CHROME_UNAVAILABLE',
      message,
    })),
  };
}

function sortDiagnostics(diagnostics: Diagnostic[]): void {
  diagnostics.sort((a, b) => {
    if (a.file !== b.file) return a.file.localeCompare(b.file);
    if (a.location.line !== b.location.line) return a.location.line - b.location.line;
    if (a.location.column !== b.location.column) return a.location.column - b.location.column;
    return a.ruleId.localeCompare(b.ruleId);
  });
}

export async function checkRendered(
  inputs: readonly SvgInput[],
  options?: RenderedCheckOptions,
): Promise<RenderedCheckReport> {
  if (inputs.length === 0) {
    return { status: 'ran', diagnostics: [], skippedRules: [] };
  }

  const config = options?.config ?? DEFAULT_CONFIG;
  const entries: ParsedEntry[] = [];
  for (const input of inputs) {
    const parsed = parseSvg(input.source, input.file);
    if (!parsed.ok) continue;
    const resolved = resolveProfile(parsed, {
      flagProfile: options?.flagProfile,
      config,
    });
    entries.push({
      parsed,
      profile: resolved.profile,
      profileSource: resolved.source,
    });
  }

  if (entries.length === 0) {
    return { status: 'ran', chromeProbed: false, diagnostics: [], skippedRules: [] };
  }

  const disabledRuleIds = new Set(
    RENDERED_RULE_IDS.filter((ruleId) => getOverrideSeverity(config, ruleId) === 'off'),
  );
  const skippedRules: SkippedRule[] = [...disabledRuleIds].map((ruleId) => ({
    ruleId,
    layer: 'rendered',
    reason: 'RULE_DISABLED',
  }));

  const hasActiveRenderedRule = entries.some((entry) =>
    RENDERED_RULE_IDS.some((ruleId) => {
      if (disabledRuleIds.has(ruleId)) return false;
      const meta = getCatalogRule(ruleId);
      return !meta || meta.profiles.includes(entry.profile);
    }),
  );

  if (!hasActiveRenderedRule) {
    return { status: 'ran', chromeProbed: false, diagnostics: [], skippedRules };
  }

  const externalSession = options?.session;
  let session = externalSession;
  if (!session) {
    try {
      session = await createBrowserSession({
        chromePath: options?.chromePath,
        idleTimeoutMs: options?.idleTimeoutMs,
        launchTimeoutMs: options?.launchTimeoutMs,
        commandTimeoutMs: options?.commandTimeoutMs,
      });
    } catch (error) {
      if (error instanceof ChromeUnavailableError) {
        return buildChromeUnavailableReport(error.message);
      }
      throw error;
    }
  }

  const diagnostics: Diagnostic[] = [];
  const ranRuleIds = new Set<string>();
  const excludedRuleIds = new Set<string>();
  const probeExpression = buildProbeExpression({
    includeStrokeInViewBox: options?.includeStrokeInViewBox,
  });

  try {
    for (const entry of entries) {
      const mountMode = getMountMode(entry.profile);
      await session.loadSvg(entry.parsed.source, mountMode);
      const rawProbe = await session.evaluate<ProbeRawResult>(probeExpression);
      const result = evaluateRenderedProbe({
        parsed: entry.parsed,
        profile: entry.profile,
        profileSource: entry.profileSource,
        rawProbe,
        config,
      });
      if (!result.probe.hasSvg) continue;

      for (const ruleId of result.ranRuleIds) {
        ranRuleIds.add(ruleId);
      }
      for (const skipped of result.skippedRules) {
        if (skipped.reason === 'PROFILE_EXCLUDED') {
          excludedRuleIds.add(skipped.ruleId);
        }
      }
      diagnostics.push(...result.diagnostics);
    }
  } finally {
    if (!externalSession) {
      await session.close();
    }
  }

  for (const ruleId of excludedRuleIds) {
    if (!ranRuleIds.has(ruleId)) {
      skippedRules.push({
        ruleId,
        layer: 'rendered',
        reason: 'PROFILE_EXCLUDED',
      });
    }
  }

  sortDiagnostics(diagnostics);
  return { status: 'ran', chromeProbed: true, diagnostics, skippedRules };
}
