import * as cssTree from '../css-tree.js';
import type { CssNode } from 'css-tree';
import { type Element, isTag } from 'domhandler';
import { getCatalogRule } from '../catalog.js';
import type { Diagnostic, DiagnosticLocation } from '../diagnostics.js';
import type { ParsedSvg } from '../parser.js';
import type { MiterConfig, Severity } from '../types.js';
import type { StaticRuleContext } from './types.js';

export function walkElements(root: Element, visitor: (el: Element) => void): void {
  visitor(root);
  for (const child of root.children) {
    if (isTag(child)) {
      walkElements(child, visitor);
    }
  }
}

function formatElementSelector(el: Element): string {
  const id = el.attribs['id']?.trim();
  if (id) {
    return `${el.name}#${id}`;
  }
  const firstClass = el.attribs['class']?.trim().split(/\s+/)[0];
  if (firstClass) {
    return `${el.name}.${firstClass}`;
  }
  return el.name;
}

export function getElementLocation(parsed: ParsedSvg, el: Element): DiagnosticLocation {
  const pos = parsed.indexToLineCol(el.startIndex ?? 0);
  return {
    line: pos.line,
    column: pos.column,
    selector: formatElementSelector(el),
  };
}

export function getRuleOverride(
  config: MiterConfig,
  ruleId: string,
): {
  severity?: 'off' | 'warn' | 'error';
  decimals?: number;
  maxNodes?: number;
} {
  const entry = config.rules[ruleId];
  if (!entry) {
    return {};
  }
  if (typeof entry === 'string') {
    return { severity: entry };
  }
  return entry;
}

export function createDiagnostic(draft: {
  ruleId: string;
  ctx: StaticRuleContext;
  location: DiagnosticLocation;
  summary: string;
  evidence?: Record<string, unknown>;
  severityOverride?: Severity;
}): Diagnostic {
  const meta = getCatalogRule(draft.ruleId);
  if (!meta) {
    throw new Error(`Rule "${draft.ruleId}" is missing from specs/dist/catalog.json`);
  }
  const defaultSeverity = meta.profileSeverities?.[draft.ctx.profile] ?? meta.severity;
  return {
    ruleId: meta.id,
    category: meta.category,
    layer: meta.layer,
    severity: draft.severityOverride ?? defaultSeverity,
    autofixable: meta.autofixable,
    file: draft.ctx.parsed.file,
    profile: draft.ctx.profile,
    profileSource: draft.ctx.profileSource,
    location: draft.location,
    summary: draft.summary,
    evidence: draft.evidence ?? {},
    why: meta.why,
    fix: meta.implementAndFix,
    doNot: meta.doNot,
  };
}

const URL_FRAGMENT_RE = /url\(\s*['"]?#([^'"\s)]+)['"]?\s*\)/gi;

export function extractUrlFragmentIds(value: string): string[] {
  const ids: string[] = [];
  for (const match of value.matchAll(URL_FRAGMENT_RE)) {
    const id = match[1];
    if (id) {
      ids.push(id);
    }
  }
  return ids;
}

export function parseCssFragment(
  input: string,
  context: 'value' | 'declarationList',
): { ast: CssNode | null; parseErrors: string[] } {
  const parseErrors: string[] = [];
  try {
    const ast = cssTree.parse(input, {
      context,
      positions: true,
      onParseError(error) {
        parseErrors.push(error.message);
      },
    });
    return { ast, parseErrors };
  } catch (error) {
    parseErrors.push(error instanceof Error ? error.message : String(error));
    return { ast: null, parseErrors };
  }
}
