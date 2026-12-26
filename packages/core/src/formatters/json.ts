import type { CombinedReport } from './compact.js';

export function formatJson(report: CombinedReport): string {
  const payload = {
    schemaVersion: 1,
    verdicts: report.verdicts,
    fatal: report.fatal,
    summary: report.summary,
    ...(report.environment ? { environment: report.environment } : {}),
  };
  return JSON.stringify(payload, null, 2);
}
