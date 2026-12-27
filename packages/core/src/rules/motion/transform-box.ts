import * as cssTree from '../../css-tree.js';
import type { Declaration } from 'css-tree';
import type { Element } from 'domhandler';
import type { Diagnostic } from '../../diagnostics.js';
import { createDiagnostic, getElementLocation } from '../helpers.js';
import type { StaticRule, StaticRuleContext } from '../types.js';
import {
  analyzeMotionDocument,
  extractAnimationInfo,
  matchesSelector,
  type MotionDocument,
} from './shared.js';

const REQUIRE_TRANSFORM_BOX_ID = 'miter/motion/require-transform-box';

const TRANSFORM_PROPS = new Set(['transform', 'rotate', 'scale', 'translate']);
const VALID_TRANSFORM_BOXES = new Set(['fill-box', 'view-box']);

function hasTransformProperty(declarations: readonly Declaration[]): boolean {
  return declarations.some((decl) => TRANSFORM_PROPS.has(decl.property.toLowerCase()));
}

export function getTransformBoxValue(declarations: readonly Declaration[]): string | null {
  let found: string | null = null;
  for (const decl of declarations) {
    if (decl.property.toLowerCase() === 'transform-box') {
      found = cssTree.generate(decl.value).trim().toLowerCase();
    }
  }
  return found;
}

export function collectTransformMetadata(doc: MotionDocument): {
  transformKeyframes: Set<string>;
  effectiveTransformBox: Map<Element, string>;
  elementsWithTransformDecl: Set<Element>;
} {
  const transformKeyframes = new Set<string>();
  for (const [name, kf] of doc.keyframes) {
    if (kf.declarations.some((decl) => TRANSFORM_PROPS.has(decl.property))) {
      transformKeyframes.add(name);
    }
  }

  const effectiveTransformBox = new Map<Element, string>();
  const elementsWithTransformDecl = new Set<Element>();

  for (const styleRule of doc.styleRules) {
    if (styleRule.inReducedMotion) {
      continue;
    }
    const tb = getTransformBoxValue(styleRule.declarations);
    const hasTransform = hasTransformProperty(styleRule.declarations);
    if (tb === null && !hasTransform) {
      continue;
    }
    for (const selector of styleRule.selectors) {
      for (const el of doc.allElements) {
        if (!matchesSelector(el, selector)) {
          continue;
        }
        if (tb !== null) {
          effectiveTransformBox.set(el, tb);
        }
        if (hasTransform) {
          elementsWithTransformDecl.add(el);
        }
      }
    }
  }

  for (const [el, inlineDecls] of doc.inlineDeclarations) {
    const tb = getTransformBoxValue(inlineDecls);
    if (tb !== null) {
      effectiveTransformBox.set(el, tb);
    }
    if (hasTransformProperty(inlineDecls)) {
      elementsWithTransformDecl.add(el);
    }
  }

  return { transformKeyframes, effectiveTransformBox, elementsWithTransformDecl };
}

export function targetsTransform(
  declarations: readonly Declaration[],
  transformKeyframes: ReadonlySet<string>,
  matchedElements: readonly Element[],
  elementsWithTransformDecl: ReadonlySet<Element>,
): boolean {
  const info = extractAnimationInfo(declarations);
  if (info.hasAnimation && info.animationNames.some((name) => transformKeyframes.has(name))) {
    return true;
  }
  if (!info.hasTransition) {
    return false;
  }
  if (info.transitionProps.some((prop) => TRANSFORM_PROPS.has(prop))) {
    return true;
  }
  return (
    info.transitionProps.includes('all') &&
    matchedElements.some((el) => elementsWithTransformDecl.has(el))
  );
}

function checkRequireTransformBox(ctx: StaticRuleContext): Diagnostic[] {
  const doc = analyzeMotionDocument(ctx);
  const { transformKeyframes, effectiveTransformBox, elementsWithTransformDecl } =
    collectTransformMetadata(doc);
  const diagnostics: Diagnostic[] = [];

  for (const styleRule of doc.styleRules) {
    if (styleRule.inReducedMotion) {
      continue;
    }
    const matchedElements = doc.allElements.filter((el) =>
      styleRule.selectors.some((selector) => matchesSelector(el, selector)),
    );
    if (
      !targetsTransform(
        styleRule.declarations,
        transformKeyframes,
        matchedElements,
        elementsWithTransformDecl,
      )
    ) {
      continue;
    }

    if (matchedElements.length > 0) {
      const missingEl = matchedElements.find((el) => {
        const tb = effectiveTransformBox.get(el);
        return tb === undefined || !VALID_TRANSFORM_BOXES.has(tb);
      });
      if (missingEl) {
        diagnostics.push(
          createDiagnostic({
            ruleId: REQUIRE_TRANSFORM_BOX_ID,
            ctx,
            location: styleRule.location,
            summary:
              'CSS animation/transition targeting transform is missing transform-box: fill-box (or explicit view-box).',
            evidence: {
              source: 'style-tag',
              selector: cssTree.generate(styleRule.rule.prelude),
              transformBox: effectiveTransformBox.get(missingEl) ?? null,
            },
          }),
        );
      }
    } else {
      const ruleTb = getTransformBoxValue(styleRule.declarations);
      if (ruleTb === null || !VALID_TRANSFORM_BOXES.has(ruleTb)) {
        diagnostics.push(
          createDiagnostic({
            ruleId: REQUIRE_TRANSFORM_BOX_ID,
            ctx,
            location: styleRule.location,
            summary:
              'CSS animation/transition targeting transform is missing transform-box: fill-box (or explicit view-box).',
            evidence: {
              source: 'style-tag',
              selector: cssTree.generate(styleRule.rule.prelude),
              transformBox: ruleTb,
            },
          }),
        );
      }
    }
  }

  for (const [el, inlineDecls] of doc.inlineDeclarations) {
    if (!targetsTransform(inlineDecls, transformKeyframes, [el], elementsWithTransformDecl)) {
      continue;
    }
    const tb = effectiveTransformBox.get(el);
    if (tb === undefined || !VALID_TRANSFORM_BOXES.has(tb)) {
      diagnostics.push(
        createDiagnostic({
          ruleId: REQUIRE_TRANSFORM_BOX_ID,
          ctx,
          location: getElementLocation(ctx.parsed, el),
          summary:
            'Inline CSS animation/transition targeting transform is missing transform-box: fill-box (or explicit view-box).',
          evidence: {
            source: 'inline-style',
            transformBox: tb ?? null,
          },
        }),
      );
    }
  }

  return diagnostics;
}

export const TRANSFORM_BOX_RULE: StaticRule = {
  id: REQUIRE_TRANSFORM_BOX_ID,
  checkFile: checkRequireTransformBox,
};
