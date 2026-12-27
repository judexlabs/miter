import * as cssTree from '../../css-tree.js';
import type { Declaration } from 'css-tree';
import { type Element, isTag } from 'domhandler';
import type { Diagnostic } from '../../diagnostics.js';
import { createDiagnostic, getElementLocation } from '../helpers.js';
import {
  analyzeMotionDocument,
  matchesSelector,
  type MotionDocument,
  type ParsedStyleRule,
} from '../motion/shared.js';
import type { StaticRule, StaticRuleContext } from '../types.js';

const NON_SCALING_STROKE_ID = 'miter/diagram/non-scaling-stroke';

export const SHAPE_TAGS = new Set([
  'path',
  'line',
  'polyline',
  'polygon',
  'rect',
  'circle',
  'ellipse',
]);
export const NON_VISUAL_CONTAINERS = new Set(['clipPath', 'mask']);

interface StrokeStyle {
  stroke: string | null;
  strokeWidth: string | null;
  vectorEffect: string | null;
}

function applyDeclarations(state: StrokeStyle, declarations: readonly Declaration[]): StrokeStyle {
  let { stroke, strokeWidth, vectorEffect } = state;
  for (const decl of declarations) {
    const prop = decl.property.toLowerCase();
    const val = cssTree.generate(decl.value).trim();
    if (prop === 'stroke') {
      stroke = val;
    } else if (prop === 'stroke-width') {
      strokeWidth = val;
    } else if (prop === 'vector-effect') {
      vectorEffect = val;
    }
  }
  return { stroke, strokeWidth, vectorEffect };
}

export function resolveElementStroke(
  el: Element,
  inherited: StrokeStyle,
  styleRules: readonly ParsedStyleRule[],
  inlineDeclarations: MotionDocument['inlineDeclarations'],
): StrokeStyle {
  let state: StrokeStyle = {
    stroke: el.attribs['stroke'] ?? inherited.stroke,
    strokeWidth: el.attribs['stroke-width'] ?? inherited.strokeWidth,
    vectorEffect: el.attribs['vector-effect'] ?? null,
  };

  for (const styleRule of styleRules) {
    if (styleRule.inReducedMotion) {
      continue;
    }
    if (styleRule.selectors.some((sel) => matchesSelector(el, sel, { rejectStatePseudos: true }))) {
      state = applyDeclarations(state, styleRule.declarations);
    }
  }

  const inlineDecls = inlineDeclarations.get(el);
  if (inlineDecls) {
    state = applyDeclarations(state, inlineDecls);
  }

  return state;
}

export function isEffectiveStrokeActive(state: StrokeStyle): boolean {
  if (!state.stroke) {
    return false;
  }
  const strokeLower = state.stroke.trim().toLowerCase();
  if (strokeLower.length === 0 || strokeLower === 'none') {
    return false;
  }
  if (state.strokeWidth) {
    const numericWidth = Number.parseFloat(state.strokeWidth);
    if (Number.isFinite(numericWidth) && numericWidth <= 0) {
      return false;
    }
  }
  return true;
}

function checkNonScalingStroke(ctx: StaticRuleContext): Diagnostic[] {
  if (ctx.profile !== 'diagram') {
    return [];
  }

  const doc = analyzeMotionDocument(ctx);
  const diagnostics: Diagnostic[] = [];

  const visit = (el: Element, inherited: StrokeStyle, insideClipOrMask: boolean): void => {
    const nextClipOrMask = insideClipOrMask || NON_VISUAL_CONTAINERS.has(el.name);
    const effective = resolveElementStroke(el, inherited, doc.styleRules, doc.inlineDeclarations);

    if (
      !nextClipOrMask &&
      SHAPE_TAGS.has(el.name) &&
      isEffectiveStrokeActive(effective) &&
      effective.vectorEffect?.trim().toLowerCase() !== 'non-scaling-stroke'
    ) {
      diagnostics.push(
        createDiagnostic({
          ruleId: NON_SCALING_STROKE_ID,
          ctx,
          location: getElementLocation(ctx.parsed, el),
          summary: `Stroked <${el.name}> in diagram is missing vector-effect="non-scaling-stroke".`,
          evidence: {
            tag: el.name,
            stroke: effective.stroke,
            strokeWidth: effective.strokeWidth,
            vectorEffect: effective.vectorEffect,
          },
        }),
      );
    }

    for (const child of el.children) {
      if (isTag(child)) {
        visit(child, effective, nextClipOrMask);
      }
    }
  };

  visit(ctx.parsed.root, { stroke: null, strokeWidth: null, vectorEffect: null }, false);

  return diagnostics;
}

export const NON_SCALING_STROKE_RULE: StaticRule = {
  id: NON_SCALING_STROKE_ID,
  checkFile: checkNonScalingStroke,
};
