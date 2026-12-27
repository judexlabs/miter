import type { Declaration } from 'css-tree';
import * as cssTree from '../../css-tree.js';
import { type Element, isTag } from 'domhandler';
import type { Diagnostic } from '../../diagnostics.js';
import { createDiagnostic, getElementLocation } from '../helpers.js';
import type { StaticRule, StaticRuleContext } from '../types.js';
import {
  analyzeMotionDocument,
  extractAnimationInfo,
  matchesSelector,
  type MotionDocument,
  resolveSmilTarget,
} from './shared.js';

const REQUIRE_PATH_LENGTH_ONE_ID = 'miter/motion/require-path-length-one';

const SHAPE_TAGS = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);

function parseNumericList(raw: string): number[] {
  const nums: number[] = [];
  for (const token of raw.trim().split(/[\s,;]+/)) {
    if (!token) {
      continue;
    }
    const parsed = Number.parseFloat(token);
    if (Number.isFinite(parsed)) {
      nums.push(parsed);
    }
  }
  return nums;
}

function getEffectiveDashArray(el: Element, doc: MotionDocument): number[] {
  let raw: string | null = null;
  const chain: Element[] = [];
  let cur: Element | null = el;
  while (cur) {
    chain.push(cur);
    cur = cur.parent && isTag(cur.parent) ? cur.parent : null;
  }
  chain.reverse();

  for (const node of chain) {
    const attr = node.attribs['stroke-dasharray'];
    if (attr !== undefined) {
      raw = attr;
    }
  }

  for (const styleRule of doc.styleRules) {
    if (styleRule.inReducedMotion) {
      continue;
    }
    if (
      !styleRule.selectors.some((sel) => matchesSelector(el, sel, { rejectStatePseudos: true }))
    ) {
      continue;
    }
    for (const decl of styleRule.declarations) {
      if (decl.property.toLowerCase() === 'stroke-dasharray') {
        raw = cssTree.generate(decl.value).trim();
      }
    }
  }

  const inlineDecls = doc.inlineDeclarations.get(el);
  if (inlineDecls) {
    for (const decl of inlineDecls) {
      if (decl.property.toLowerCase() === 'stroke-dasharray') {
        raw = cssTree.generate(decl.value).trim();
      }
    }
  }

  if (!raw || raw.trim().toLowerCase() === 'none') {
    return [];
  }
  return parseNumericList(raw);
}

function isMarchingAntsPattern(
  dashSegments: readonly number[],
  endpoints: readonly number[],
  isInfinite: boolean,
): boolean {
  if (dashSegments.length < 2) {
    return false;
  }
  if (isInfinite) {
    return true;
  }
  const firstDash = dashSegments[0];
  if (dashSegments.some((seg) => seg !== firstDash)) {
    return true;
  }
  if (endpoints.length >= 2) {
    const first = endpoints[0];
    const last = endpoints[endpoints.length - 1];
    if (first !== undefined && last !== undefined) {
      const period = dashSegments.reduce((sum, seg) => sum + seg, 0);
      if (Math.abs(Math.abs(first - last) - period) < 1e-6) {
        return true;
      }
    }
  }
  return false;
}

function hasPathLengthOne(el: Element): boolean {
  const raw = el.attribs['pathLength']?.trim();
  if (!raw) {
    return false;
  }
  return Number(raw) === 1;
}

function extractSmilEndpoints(smilEl: Element): number[] {
  const valuesAttr = smilEl.attribs['values'];
  if (valuesAttr && valuesAttr.trim().length > 0) {
    return parseNumericList(valuesAttr);
  }
  const out: number[] = [];
  for (const attr of ['from', 'to', 'by'] as const) {
    const raw = smilEl.attribs[attr];
    if (raw) {
      out.push(...parseNumericList(raw));
    }
  }
  return out;
}

function collectShapeTargets(matched: Element[]): Element[] {
  const targets = new Set<Element>();
  for (const el of matched) {
    if (SHAPE_TAGS.has(el.name)) {
      targets.add(el);
    }
  }
  return Array.from(targets);
}

function checkRequirePathLengthOne(ctx: StaticRuleContext): Diagnostic[] {
  const doc = analyzeMotionDocument(ctx);
  const diagnostics: Diagnostic[] = [];
  const reportedElements = new Set<Element>();

  const keyframeDashOffsets = new Map<string, number[]>();
  for (const [name, kf] of doc.keyframes) {
    const values: number[] = [];
    for (const decl of kf.declarations) {
      if (decl.property === 'stroke-dashoffset') {
        values.push(...parseNumericList(decl.valueText));
      }
    }
    if (values.length > 0) {
      keyframeDashOffsets.set(name, values);
    }
  }

  const reportTarget = (
    el: Element,
    source: 'style-tag' | 'inline-style' | 'smil',
    dashSegments: readonly number[],
  ): void => {
    if (reportedElements.has(el)) {
      return;
    }
    reportedElements.add(el);
    diagnostics.push(
      createDiagnostic({
        ruleId: REQUIRE_PATH_LENGTH_ONE_ID,
        ctx,
        location: getElementLocation(ctx.parsed, el),
        summary: 'Stroke draw-on/reveal animation is missing pathLength="1" on the target shape.',
        evidence: {
          source,
          strokeDasharray: dashSegments,
        },
      }),
    );
  };

  const evaluateCssMotion = (
    declarations: Declaration[],
    targets: Element[],
    source: 'style-tag' | 'inline-style',
  ): void => {
    const info = extractAnimationInfo(declarations);
    const drawOnNames = info.animationNames.filter((name) => {
      const offsets = keyframeDashOffsets.get(name);
      return offsets !== undefined && offsets.some((val) => val === 0);
    });
    const transitionsDashOffset =
      info.hasTransition && info.transitionProps.includes('stroke-dashoffset');

    if (drawOnNames.length === 0 && !transitionsDashOffset) {
      return;
    }

    const offsets =
      drawOnNames.length > 0 ? (keyframeDashOffsets.get(drawOnNames[0] ?? '') ?? []) : [];

    for (const target of targets) {
      if (hasPathLengthOne(target)) {
        continue;
      }
      const dashSegments = getEffectiveDashArray(target, doc);
      if (isMarchingAntsPattern(dashSegments, offsets, info.isInfinite)) {
        continue;
      }
      reportTarget(target, source, dashSegments);
    }
  };

  for (const styleRule of doc.styleRules) {
    if (styleRule.inReducedMotion) {
      continue;
    }
    const matched = doc.allElements.filter((el) =>
      styleRule.selectors.some((sel) => matchesSelector(el, sel)),
    );
    evaluateCssMotion(styleRule.declarations, collectShapeTargets(matched), 'style-tag');
  }

  for (const [el, declarations] of doc.inlineDeclarations) {
    if (!SHAPE_TAGS.has(el.name)) {
      continue;
    }
    evaluateCssMotion([...declarations], [el], 'inline-style');
  }

  for (const smilEl of doc.smilElements) {
    if (smilEl.attribs['attributeName']?.trim().toLowerCase() !== 'stroke-dashoffset') {
      continue;
    }
    const target = resolveSmilTarget(smilEl, doc.byId);
    if (!target || !SHAPE_TAGS.has(target.name) || hasPathLengthOne(target)) {
      continue;
    }
    const endpoints = extractSmilEndpoints(smilEl);
    const isInfinite = smilEl.attribs['repeatCount']?.trim().toLowerCase() === 'indefinite';
    const dashSegments = getEffectiveDashArray(target, doc);
    if (isMarchingAntsPattern(dashSegments, endpoints, isInfinite)) {
      continue;
    }
    if (endpoints.some((val) => val === 0)) {
      reportTarget(target, 'smil', dashSegments);
    }
  }

  return diagnostics;
}

export const PATH_LENGTH_RULE: StaticRule = {
  id: REQUIRE_PATH_LENGTH_ONE_ID,
  checkFile: checkRequirePathLengthOne,
};
