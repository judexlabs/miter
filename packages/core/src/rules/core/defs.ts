import type { Element } from 'domhandler';
import type { Diagnostic } from '../../diagnostics.js';
import { createDiagnostic, getElementLocation, walkElements } from '../helpers.js';
import type { StaticRule, StaticRuleContext } from '../types.js';

const DEFS_ID_COLLISION_ID = 'miter/core/defs-id-collision';

const GENERIC_EXPORTER_ID_PATTERNS: readonly RegExp[] = [
  /^clip\d*$/i,
  /^clippath\d*$/i,
  /^clip_\d+$/i,
  /^paint\d+_(?:linear|radial|angular|diamond)(?:_\d+)*$/i,
  /^filter\d+$/i,
  /^filter\d+_[a-z](?:_\d+)*$/i,
  /^grad\d*$/i,
  /^gradient\d*$/i,
  /^(?:linear|radial)[-_]?gradient[-_]?\d*$/i,
  /^mask\d*$/i,
  /^mask\d+_\d+_\d+$/i,
  /^pattern\d*$/i,
  /^layer[-_]?\d+$/i,
  /^svg[-_]?\d+$/i,
  /^path\d+$/i,
  /^rect\d+$/i,
  /^circle\d+$/i,
  /^ellipse\d+$/i,
  /^g\d+$/i,
  /^group[-_]?\d+$/i,
  /^defs\d*$/i,
  /^id\d*$/i,
];

export function isGenericExporterId(id: string): boolean {
  return GENERIC_EXPORTER_ID_PATTERNS.some((pattern) => pattern.test(id));
}

function collectElementIds(root: Element): Array<{ id: string; element: Element }> {
  const entries: Array<{ id: string; element: Element }> = [];
  walkElements(root, (el) => {
    const id = el.attribs['id']?.trim();
    if (id) {
      entries.push({ id, element: el });
    }
  });
  return entries;
}

function checkDefsIdCollisionFile(ctx: StaticRuleContext): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const seen = new Map<string, Element>();

  for (const { id, element } of collectElementIds(ctx.parsed.root)) {
    const location = getElementLocation(ctx.parsed, element);

    if (seen.has(id)) {
      diagnostics.push(
        createDiagnostic({
          ruleId: DEFS_ID_COLLISION_ID,
          ctx,
          location,
          severityOverride: 'error',
          summary: `Duplicate SVG id "${id}" within document.`,
          evidence: {
            kind: 'duplicate-id',
            id,
          },
        }),
      );
    } else {
      seen.set(id, element);
    }

    if (isGenericExporterId(id)) {
      diagnostics.push(
        createDiagnostic({
          ruleId: DEFS_ID_COLLISION_ID,
          ctx,
          location,
          severityOverride: ctx.profile === 'standalone' ? 'warn' : 'error',
          summary: `Generic exporter id "${id}" risks collision when embedded inline.`,
          evidence: {
            kind: 'generic-exporter-id',
            id,
          },
        }),
      );
    }
  }

  return diagnostics;
}

interface BatchIdOccurrence {
  ctx: StaticRuleContext;
  element: Element;
}

function checkDefsIdCollisionBatch(contexts: readonly StaticRuleContext[]): Diagnostic[] {
  if (contexts.length < 2) {
    return [];
  }

  const byId = new Map<string, BatchIdOccurrence[]>();
  for (const ctx of contexts) {
    if (ctx.profile === 'standalone') {
      continue;
    }
    const seenInFile = new Set<string>();
    for (const { id, element } of collectElementIds(ctx.parsed.root)) {
      if (seenInFile.has(id)) {
        continue;
      }
      seenInFile.add(id);
      const list = byId.get(id);
      if (list) {
        list.push({ ctx, element });
      } else {
        byId.set(id, [{ ctx, element }]);
      }
    }
  }

  const diagnostics: Diagnostic[] = [];
  for (const [id, occurrences] of byId) {
    const distinctFiles = new Set(occurrences.map((occ) => occ.ctx.parsed.file));
    if (distinctFiles.size < 2) {
      continue;
    }
    const files = Array.from(distinctFiles).sort();
    for (const occ of occurrences) {
      diagnostics.push(
        createDiagnostic({
          ruleId: DEFS_ID_COLLISION_ID,
          ctx: occ.ctx,
          location: getElementLocation(occ.ctx.parsed, occ.element),
          severityOverride: 'error',
          summary: `Cross-file duplicate SVG id "${id}" shared across ${files.join(', ')}.`,
          evidence: {
            kind: 'cross-file-duplicate',
            id,
            files,
          },
        }),
      );
    }
  }

  return diagnostics;
}

export const DEFS_RULES: readonly StaticRule[] = [
  {
    id: DEFS_ID_COLLISION_ID,
    checkFile: checkDefsIdCollisionFile,
    checkBatch: checkDefsIdCollisionBatch,
  },
];
