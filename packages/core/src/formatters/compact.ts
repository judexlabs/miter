import type { StaticCheckReport } from '../engine.js';

export interface CombinedReport extends StaticCheckReport {
  environment?: {
    chromeAvailable?: boolean;
    chromePath?: string;
    renderedSkippedReason?: string;
  };
}

export function formatCompact(report: CombinedReport): string {
  const lines: string[] = [];
  let chromeSkippedCount = 0;

  for (const fatal of report.fatal) {
    lines.push(`${fatal.file}: fatal [${fatal.code}] ${fatal.message}`);
  }

  for (const verdict of report.verdicts) {
    for (const diag of verdict.diagnostics) {
      const sel = diag.location.selector ? ` (${diag.location.selector})` : '';
      lines.push(
        `${diag.file}:${diag.location.line}:${diag.location.column} ${diag.severity} ${diag.ruleId}${sel} ${diag.summary}`,
      );
    }

    for (const skipped of verdict.skipped) {
      if (skipped.reason === 'CHROME_UNAVAILABLE') {
        chromeSkippedCount += 1;
        const msg = skipped.message ? ` - ${skipped.message}` : '';
        lines.push(`${verdict.file}: skipped ${skipped.ruleId} (${skipped.reason})${msg}`);
      } else if (skipped.reason === 'STATIC_ONLY') {
        lines.push(`${verdict.file}: skipped ${skipped.ruleId} (${skipped.reason})`);
      }
    }
  }

  const parts = [
    `${report.verdicts.length} file(s)`,
    `${report.summary.errors} error(s)`,
    `${report.summary.warnings} warning(s)`,
    `${report.summary.infos} info(s)`,
  ];
  if (report.fatal.length > 0) {
    parts.push(`${report.fatal.length} fatal`);
  }
  if (chromeSkippedCount > 0) {
    parts.push(`${chromeSkippedCount} skipped (CHROME_UNAVAILABLE)`);
  }
  lines.push(parts.join(', '));

  return lines.join('\n');
}
