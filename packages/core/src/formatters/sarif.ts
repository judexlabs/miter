import { getCatalog } from '../catalog.js';
import type { Severity } from '../types.js';
import type { CombinedReport } from './compact.js';

export type { CombinedReport };

type SarifLevel = 'error' | 'warning' | 'note';

interface SarifRule {
  id: string;
  shortDescription: { text: string };
  fullDescription: { text: string };
  help: { text: string; markdown: string };
  defaultConfiguration: { level: SarifLevel };
  properties: {
    category?: string;
    layer?: string;
    autofixable?: boolean;
    standards?: string[];
  };
}

interface SarifResult {
  ruleId: string;
  ruleIndex: number;
  level: SarifLevel;
  message: { text: string };
  locations: Array<{
    physicalLocation: {
      artifactLocation: { uri: string };
      region: { startLine: number; startColumn: number };
    };
  }>;
  properties: Record<string, unknown>;
}

const SARIF_SCHEMA = 'https://json.schemastore.org/sarif-2.1.0.json';

function mapSeverityToLevel(severity: Severity): SarifLevel {
  if (severity === 'error') {
    return 'error';
  }
  if (severity === 'warn') {
    return 'warning';
  }
  return 'note';
}

function normalizeUri(filePath: string): string {
  return filePath.replaceAll('\\', '/');
}

function buildRulesList(report: CombinedReport): {
  rules: SarifRule[];
  indexById: Map<string, number>;
} {
  const rules: SarifRule[] = [];
  const indexById = new Map<string, number>();

  for (const meta of getCatalog()) {
    indexById.set(meta.id, rules.length);
    rules.push({
      id: meta.id,
      shortDescription: { text: meta.summary },
      fullDescription: { text: meta.why },
      help: {
        text: `${meta.implementAndFix}\n\nDo NOT:\n${meta.doNot}`,
        markdown: `${meta.implementAndFix}\n\n**Do NOT:**\n${meta.doNot}`,
      },
      defaultConfiguration: { level: mapSeverityToLevel(meta.severity) },
      properties: {
        category: meta.category,
        layer: meta.layer,
        autofixable: meta.autofixable,
        standards: meta.standards,
      },
    });
  }

  for (const fatal of report.fatal) {
    if (indexById.has(fatal.code)) {
      continue;
    }
    indexById.set(fatal.code, rules.length);
    rules.push({
      id: fatal.code,
      shortDescription: {
        text:
          fatal.code === 'MTR-PARSE-001'
            ? 'Fatal SVG/XML parse error.'
            : 'Required runtime environment unavailable.',
      },
      fullDescription: { text: fatal.message },
      help: { text: fatal.message, markdown: fatal.message },
      defaultConfiguration: { level: 'error' },
      properties: {},
    });
  }

  return { rules, indexById };
}

export function formatSarif(report: CombinedReport): string {
  const { rules, indexById } = buildRulesList(report);
  const results: SarifResult[] = [];

  for (const verdict of report.verdicts) {
    for (const diag of verdict.diagnostics) {
      let ruleIndex = indexById.get(diag.ruleId);
      if (ruleIndex === undefined) {
        ruleIndex = rules.length;
        indexById.set(diag.ruleId, ruleIndex);
        rules.push({
          id: diag.ruleId,
          shortDescription: { text: diag.summary },
          fullDescription: { text: diag.why },
          help: { text: diag.fix, markdown: diag.fix },
          defaultConfiguration: { level: mapSeverityToLevel(diag.severity) },
          properties: {
            category: diag.category,
            layer: diag.layer,
            autofixable: diag.autofixable,
          },
        });
      }

      results.push({
        ruleId: diag.ruleId,
        ruleIndex,
        level: mapSeverityToLevel(diag.severity),
        message: { text: diag.summary },
        locations: [
          {
            physicalLocation: {
              artifactLocation: { uri: normalizeUri(diag.file) },
              region: {
                startLine: Math.max(1, diag.location.line),
                startColumn: Math.max(1, diag.location.column),
              },
            },
          },
        ],
        properties: {
          category: diag.category,
          layer: diag.layer,
          profile: diag.profile,
          profileSource: diag.profileSource,
          autofixable: diag.autofixable,
          ...(diag.location.selector ? { selector: diag.location.selector } : {}),
          evidence: diag.evidence,
          why: diag.why,
          fix: diag.fix,
          doNot: diag.doNot,
        },
      });
    }
  }

  for (const fatal of report.fatal) {
    const ruleIndex = indexById.get(fatal.code) ?? 0;
    results.push({
      ruleId: fatal.code,
      ruleIndex,
      level: 'error',
      message: { text: fatal.message },
      locations: [
        {
          physicalLocation: {
            artifactLocation: { uri: normalizeUri(fatal.file) },
            region: { startLine: 1, startColumn: 1 },
          },
        },
      ],
      properties: { fatal: true },
    });
  }

  return JSON.stringify(
    {
      $schema: SARIF_SCHEMA,
      version: '2.1.0',
      runs: [
        {
          tool: {
            driver: {
              name: 'miter',
              informationUri: 'https://judexlabs.com',
              rules,
            },
          },
          results,
        },
      ],
    },
    null,
    2,
  );
}
