import { type CatalogRule, getCatalog, getCatalogRule } from '@judexlabs/miter-core/catalog';
import type { Diagnostic, SkippedRule } from '@judexlabs/miter-core/diagnostics';
import { type ParsedSvg, parseSvg } from '@judexlabs/miter-core/parser';
import { resolveProfile } from '@judexlabs/miter-core/profile';
import type {
  MiterConfig,
  MiterProfile,
  ProfileSource,
  Severity,
  SvgInput,
} from '@judexlabs/miter-core/types';
import {
  type AnalyzedProbe,
  analyzeProbe,
  getMountMode,
  isDescendantPath,
  resolveLocationByPath,
} from './probe-analysis.js';
import { buildProbeExpression } from './probe-script.js';
import type { ProbeElement, ProbeRawResult, ProbeRect } from './probe-types.js';
import { ChromeUnavailableError, createBrowserSession } from './session.js';
import type { BrowserSession } from './types.js';

const RULE_VIEWBOX_CLIPPING = 'miter/diagram/viewbox-clipping';
const RULE_TEXT_BBOX_OVERFLOW = 'miter/diagram/text-bbox-overflow';
const RULE_ELEMENT_COLLISION = 'miter/diagram/element-collision';
const RULE_EDGE_CROSSES_TEXT = 'miter/diagram/edge-crosses-text';

const DEFAULT_CONFIG: MiterConfig = {
  profiles: {},
  rules: {},
  ignore: [],
};

const RENDERED_RULE_IDS: readonly string[] = [
  RULE_VIEWBOX_CLIPPING,
  RULE_TEXT_BBOX_OVERFLOW,
  RULE_ELEMENT_COLLISION,
  RULE_EDGE_CROSSES_TEXT,
];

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

interface RuleContext {
  entry: ParsedEntry;
  config: MiterConfig;
}

function getOverrideSeverity(
  config: MiterConfig,
  ruleId: string,
): 'off' | 'warn' | 'error' | undefined {
  const entry = config.rules[ruleId];
  if (!entry) return undefined;
  return typeof entry === 'string' ? entry : entry.severity;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function roundRect(rect: ProbeRect): ProbeRect {
  return {
    x: round(rect.x),
    y: round(rect.y),
    width: round(rect.width),
    height: round(rect.height),
  };
}

function makeDiagnostic(
  ruleId: string,
  ctx: RuleContext,
  elementPath: readonly number[],
  selector: string,
  summary: string,
  evidence: Record<string, unknown>,
): Diagnostic {
  const meta: CatalogRule | undefined = getCatalogRule(ruleId);
  if (!meta) {
    throw new Error(`Rule "${ruleId}" is missing from specs/dist/catalog.json`);
  }
  const overrideSeverity = getOverrideSeverity(ctx.config, ruleId);
  const defaultSeverity: Severity = meta.profileSeverities?.[ctx.entry.profile] ?? meta.severity;
  return {
    ruleId: meta.id,
    category: meta.category,
    layer: meta.layer,
    severity: overrideSeverity && overrideSeverity !== 'off' ? overrideSeverity : defaultSeverity,
    autofixable: meta.autofixable,
    file: ctx.entry.parsed.file,
    profile: ctx.entry.profile,
    profileSource: ctx.entry.profileSource,
    location: resolveLocationByPath(ctx.entry.parsed, elementPath, selector),
    summary,
    evidence,
    why: meta.why,
    fix: meta.implementAndFix,
    doNot: meta.doNot,
  };
}

function checkViewBoxClipping(probe: AnalyzedProbe, ctx: RuleContext): Diagnostic[] {
  const viewBox = probe.viewBox;
  if (!viewBox) return [];

  const diagnostics: Diagnostic[] = [];
  for (const el of probe.elements) {
    if (el.ignored || el.clipped || el.isInvisible) continue;
    const box = el.viewBoxCheckBox;
    const left = viewBox.x - box.x;
    const top = viewBox.y - box.y;
    const right = box.x + box.width - (viewBox.x + viewBox.width);
    const bottom = box.y + box.height - (viewBox.y + viewBox.height);
    const maxOverflow = Math.max(left, top, right, bottom);

    if (maxOverflow > 1) {
      diagnostics.push(
        makeDiagnostic(
          RULE_VIEWBOX_CLIPPING,
          ctx,
          el.path,
          el.selector,
          `Element "${el.selector}" extends ${round(maxOverflow)} user units outside viewBox bounds.`,
          {
            viewBox: roundRect(viewBox),
            bbox: roundRect(box),
            overflow: {
              left: round(Math.max(0, left)),
              top: round(Math.max(0, top)),
              right: round(Math.max(0, right)),
              bottom: round(Math.max(0, bottom)),
            },
            maxOverflow: round(maxOverflow),
          },
        ),
      );
    }
  }
  return diagnostics;
}

function checkTextBboxOverflow(probe: AnalyzedProbe, ctx: RuleContext): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  for (const el of probe.elements) {
    if (!el.isText || !el.hasTextContent || el.ignored) continue;
    if (el.role === 'bg' || el.role === 'decor') continue;
    if (!el.parentBox || !el.padding) continue;

    const { left, right, top, bottom } = el.padding;
    const minPadding = Math.min(left, right, top, bottom);
    const maxOverflow = Math.max(-left, -right, -top, -bottom, 0);

    if (maxOverflow > 0.5 || minPadding < 2) {
      const summary =
        maxOverflow > 0.5
          ? `Text "${el.selector}" overflows its enclosing container by ${round(maxOverflow)} user units.`
          : `Text "${el.selector}" has only ${round(minPadding)} user units of inner padding (< 2).`;

      diagnostics.push(
        makeDiagnostic(RULE_TEXT_BBOX_OVERFLOW, ctx, el.path, el.selector, summary, {
          textBbox: roundRect(el.bbox),
          hostBbox: roundRect(el.parentBox),
          padding: {
            left: round(left),
            right: round(right),
            top: round(top),
            bottom: round(bottom),
          },
          maxOverflow: round(maxOverflow),
          minPadding: round(minPadding),
        }),
      );
    }
  }
  return diagnostics;
}

function checkPairCollisions(
  items: readonly ProbeElement[],
  ctx: RuleContext,
  kind: 'node' | 'text',
): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const a = items[i];
    if (!a) continue;
    for (let j = i + 1; j < items.length; j += 1) {
      const b = items[j];
      if (!b) continue;
      if (isDescendantPath(a.path, b.path) || isDescendantPath(b.path, a.path)) continue;

      const overlapW =
        Math.min(a.bbox.x + a.bbox.width, b.bbox.x + b.bbox.width) - Math.max(a.bbox.x, b.bbox.x);
      const overlapH =
        Math.min(a.bbox.y + a.bbox.height, b.bbox.y + b.bbox.height) - Math.max(a.bbox.y, b.bbox.y);
      if (overlapW > 2 && overlapH > 2) {
        diagnostics.push(
          makeDiagnostic(
            RULE_ELEMENT_COLLISION,
            ctx,
            b.path,
            b.selector,
            `${kind === 'node' ? 'Node' : 'Text label'} "${b.selector}" collides with "${a.selector}" (${round(overlapW)} x ${round(overlapH)} user units overlap).`,
            {
              kind,
              first: { selector: a.selector, bbox: roundRect(a.bbox) },
              second: { selector: b.selector, bbox: roundRect(b.bbox) },
              overlap: { width: round(overlapW), height: round(overlapH) },
            },
          ),
        );
      }
    }
  }
  return diagnostics;
}

function checkElementCollision(probe: AnalyzedProbe, ctx: RuleContext): Diagnostic[] {
  const canvasArea = probe.viewBox
    ? probe.viewBox.width * probe.viewBox.height
    : probe.naturalSize.width * probe.naturalSize.height;

  const nodes = probe.elements.filter((el) => {
    if (!el.closedShape || el.ignored || el.isInvisible || el.isPatternFill) return false;
    if (el.role === 'bg' || el.role === 'decor' || el.role === 'backdrop') return false;
    if (el.bbox.width < 24 || el.bbox.height < 16) return false;
    if (Math.min(el.bbox.width, el.bbox.height) <= 4) return false;
    if (canvasArea > 0 && el.bbox.width * el.bbox.height >= canvasArea * 0.85) return false;
    return true;
  });

  const texts = probe.elements.filter(
    (el) =>
      el.isText &&
      el.hasTextContent &&
      !el.ignored &&
      !el.isInvisible &&
      el.role !== 'bg' &&
      el.role !== 'decor',
  );

  return [...checkPairCollisions(nodes, ctx, 'node'), ...checkPairCollisions(texts, ctx, 'text')];
}

function checkEdgeCrossesText(probe: AnalyzedProbe, ctx: RuleContext): Diagnostic[] {
  return probe.edgeCrossings.map((crossing) =>
    makeDiagnostic(
      RULE_EDGE_CROSSES_TEXT,
      ctx,
      crossing.textPath,
      crossing.textSelector,
      `Edge "${crossing.edgeSelector}" crosses text label "${crossing.textSelector}" without an opaque backdrop.`,
      {
        edgeSelector: crossing.edgeSelector,
        textSelector: crossing.textSelector,
        edgeBbox: roundRect(crossing.edgeBbox),
        textBbox: roundRect(crossing.textBbox),
        hitPoint: { x: round(crossing.hitPoint.x), y: round(crossing.hitPoint.y) },
      },
    ),
  );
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
      const probe = analyzeProbe(rawProbe);
      if (!probe.hasSvg) continue;

      const ctx: RuleContext = { entry, config };
      const evaluators: Array<[string, (p: AnalyzedProbe, c: RuleContext) => Diagnostic[]]> = [
        [RULE_VIEWBOX_CLIPPING, checkViewBoxClipping],
        [RULE_TEXT_BBOX_OVERFLOW, checkTextBboxOverflow],
        [RULE_ELEMENT_COLLISION, checkElementCollision],
        [RULE_EDGE_CROSSES_TEXT, checkEdgeCrossesText],
      ];

      for (const [ruleId, evaluate] of evaluators) {
        if (disabledRuleIds.has(ruleId)) continue;
        const meta = getCatalogRule(ruleId);
        if (meta && !meta.profiles.includes(entry.profile)) {
          excludedRuleIds.add(ruleId);
          continue;
        }
        ranRuleIds.add(ruleId);
        diagnostics.push(...evaluate(probe, ctx));
      }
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
