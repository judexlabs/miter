import { getCatalog, getCatalogRule } from '@judexlabs/miter-core/catalog';
import type { Diagnostic, FileVerdict, SkippedRule } from '@judexlabs/miter-core/diagnostics';
import { checkStatic } from '@judexlabs/miter-core/engine';
import {
  type CombinedReport,
  formatCompact,
  formatJson,
  formatSarif,
} from '@judexlabs/miter-core/formatters';
import type { MiterConfig, MiterProfile, SvgInput } from '@judexlabs/miter-core/types';
import { discoverChrome } from '@judexlabs/miter-renderer/chrome-discovery';
import { checkRendered } from '@judexlabs/miter-renderer/geometry';
import type { BrowserSession } from '@judexlabs/miter-renderer/types';

export type OutputFormat = 'compact' | 'json' | 'sarif';
export type AuditMode = 'auto' | 'static' | 'rendered';

function getOverrideSeverity(
  config: MiterConfig,
  ruleId: string,
): 'off' | 'warn' | 'error' | undefined {
  const entry = config.rules[ruleId];
  if (!entry) return undefined;
  return typeof entry === 'string' ? entry : entry.severity;
}

function sortDiagnostics(diagnostics: Diagnostic[]): void {
  diagnostics.sort((a, b) => {
    if (a.location.line !== b.location.line) {
      return a.location.line - b.location.line;
    }
    if (a.location.column !== b.location.column) {
      return a.location.column - b.location.column;
    }
    return a.ruleId.localeCompare(b.ruleId);
  });
}

function appendSkippedRenderedRules(
  report: CombinedReport,
  config: MiterConfig,
  unavailableReason?: { reason: 'STATIC_ONLY' | 'CHROME_UNAVAILABLE'; message?: string },
): void {
  const renderedRules = getCatalog().filter((rule) => rule.layer === 'rendered');
  for (const verdict of report.verdicts) {
    if (verdict.fatal) continue;
    const existing = new Set(verdict.skipped.map((item) => item.ruleId));
    for (const rule of renderedRules) {
      if (existing.has(rule.id)) continue;
      if (getOverrideSeverity(config, rule.id) === 'off') {
        verdict.skipped.push({ ruleId: rule.id, layer: 'rendered', reason: 'RULE_DISABLED' });
        continue;
      }
      if (!rule.profiles.includes(verdict.profile)) {
        verdict.skipped.push({ ruleId: rule.id, layer: 'rendered', reason: 'PROFILE_EXCLUDED' });
        continue;
      }
      if (unavailableReason) {
        const entry: SkippedRule = {
          ruleId: rule.id,
          layer: 'rendered',
          reason: unavailableReason.reason,
          ...(unavailableReason.message ? { message: unavailableReason.message } : {}),
        };
        verdict.skipped.push(entry);
      }
    }
  }
}

export function formatReport(report: CombinedReport, format: OutputFormat): string {
  if (format === 'json') {
    return formatJson(report);
  }
  if (format === 'sarif') {
    return formatSarif(report);
  }
  return formatCompact(report);
}

export function computeExitCode(report: CombinedReport, maxWarnings?: number): number {
  if (report.fatal.length > 0) {
    return 2;
  }
  if (report.summary.errors > 0) {
    return 1;
  }
  if (maxWarnings !== undefined && report.summary.warnings > maxWarnings) {
    return 1;
  }
  return 0;
}

function hasActiveRenderedRule(verdicts: readonly FileVerdict[], config: MiterConfig): boolean {
  const renderedRules = getCatalog().filter((rule) => rule.layer === 'rendered');
  return verdicts.some(
    (verdict) =>
      !verdict.fatal &&
      renderedRules.some(
        (rule) =>
          getOverrideSeverity(config, rule.id) !== 'off' && rule.profiles.includes(verdict.profile),
      ),
  );
}

export async function runAudit(
  inputs: readonly SvgInput[],
  options: {
    flagProfile?: MiterProfile;
    config: MiterConfig;
    mode: AuditMode;
    strictEnv?: boolean;
    chromePath?: string;
    session?: BrowserSession;
  },
): Promise<CombinedReport> {
  const staticReport = checkStatic(inputs, {
    flagProfile: options.flagProfile,
    config: options.config,
  });
  const combined: CombinedReport = {
    verdicts: staticReport.verdicts,
    fatal: [...staticReport.fatal],
    summary: { ...staticReport.summary },
  };

  if (options.mode === 'static') {
    appendSkippedRenderedRules(combined, options.config, { reason: 'STATIC_ONLY' });
    return combined;
  }

  const fatalFiles = new Set(staticReport.fatal.map((item) => item.file));
  const renderedInputs = inputs.filter((input) => !fatalFiles.has(input.file));
  if (renderedInputs.length === 0) {
    return combined;
  }

  const failClosed = options.mode === 'rendered' || options.strictEnv === true;
  if (failClosed && !options.session && hasActiveRenderedRule(combined.verdicts, options.config)) {
    const discovery = discoverChrome(options.chromePath);
    if (!discovery.found) {
      combined.fatal.push({
        code: 'MTR-ENV-001',
        message: discovery.message,
        file: renderedInputs[0]?.file ?? '<environment>',
      });
      combined.environment = {
        chromeAvailable: false,
        renderedSkippedReason: 'CHROME_UNAVAILABLE',
      };
      return combined;
    }
  }

  const renderedReport = await checkRendered(renderedInputs, {
    flagProfile: options.flagProfile,
    config: options.config,
    chromePath: options.chromePath,
    session: options.session,
  });

  if (renderedReport.status === 'skipped') {
    const msg = renderedReport.skippedRules[0]?.message;
    if (failClosed) {
      combined.fatal.push({
        code: 'MTR-ENV-001',
        message: msg ?? 'Chrome/Chromium executable unavailable for rendered checks.',
        file: renderedInputs[0]?.file ?? '<environment>',
      });
    } else {
      appendSkippedRenderedRules(combined, options.config, {
        reason: 'CHROME_UNAVAILABLE',
        message: msg,
      });
    }
    combined.environment = {
      chromeAvailable: false,
      renderedSkippedReason: 'CHROME_UNAVAILABLE',
    };
    return combined;
  }

  const verdictByFile = new Map(combined.verdicts.map((verdict) => [verdict.file, verdict]));
  for (const diag of renderedReport.diagnostics) {
    const verdict = verdictByFile.get(diag.file);
    if (verdict) {
      verdict.diagnostics.push(diag);
    }
  }

  let errors = 0;
  let warnings = 0;
  let infos = 0;
  for (const verdict of combined.verdicts) {
    sortDiagnostics(verdict.diagnostics);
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
  combined.summary = { errors, warnings, infos };
  appendSkippedRenderedRules(combined, options.config);
  if (renderedReport.chromeProbed === true) {
    combined.environment = {
      chromeAvailable: true,
      ...(options.chromePath ? { chromePath: options.chromePath } : {}),
    };
  }
  return combined;
}

export function formatRuleExplanation(ruleId: string): string | null {
  const rule = getCatalogRule(ruleId);
  if (!rule) {
    return null;
  }
  const standards =
    rule.standards.length > 0 ? rule.standards.map((s) => `- ${s}`).join('\n') : '- None';
  return [
    `# ${rule.id}`,
    '',
    `- Category: ${rule.category}`,
    `- Layer: ${rule.layer}`,
    `- Default severity: ${rule.severity}`,
    `- Active profiles: ${rule.profiles.join(', ')}`,
    `- Autofixable: ${rule.autofixable ? 'yes' : 'no'}`,
    `- Status: ${rule.status}`,
    '',
    '## Summary',
    rule.summary,
    '',
    '## Why',
    rule.why,
    '',
    '## Implement & Fix',
    rule.implementAndFix,
    '',
    '## Do NOT',
    rule.doNot,
    '',
    '## Standards',
    standards,
  ].join('\n');
}
