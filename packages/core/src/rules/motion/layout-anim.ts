import type { Declaration } from 'css-tree';
import type { Diagnostic, DiagnosticLocation } from '../../diagnostics.js';
import { createDiagnostic, getElementLocation } from '../helpers.js';
import type { StaticRule, StaticRuleContext } from '../types.js';
import { analyzeMotionDocument, extractAnimationInfo } from './shared.js';

const NO_LAYOUT_PROPERTY_ANIMATION_ID = 'miter/motion/no-layout-property-animation';

const LAYOUT_PROPERTIES = new Set(['width', 'height', 'x', 'y', 'cx', 'cy', 'r', 'd', 'font-size']);

function checkTransitionDeclarations(
  declarations: readonly Declaration[],
  ctx: StaticRuleContext,
  location: DiagnosticLocation,
  source: 'style-tag' | 'inline-style',
): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const info = extractAnimationInfo(declarations);
  if (!info.hasTransition) {
    return diagnostics;
  }
  for (const prop of info.transitionProps) {
    if (LAYOUT_PROPERTIES.has(prop)) {
      diagnostics.push(
        createDiagnostic({
          ruleId: NO_LAYOUT_PROPERTY_ANIMATION_ID,
          ctx,
          location,
          summary: `Animating layout property "${prop}" via CSS transition triggers main-thread geometry recalculation.`,
          evidence: {
            source,
            property: prop,
          },
        }),
      );
    }
  }
  return diagnostics;
}

function checkNoLayoutPropertyAnimation(ctx: StaticRuleContext): Diagnostic[] {
  const doc = analyzeMotionDocument(ctx);

  if (ctx.profile === 'standalone' && doc.hasReducedMotionMedia) {
    return [];
  }

  const diagnostics: Diagnostic[] = [];

  for (const kf of doc.keyframes.values()) {
    for (const decl of kf.declarations) {
      if (LAYOUT_PROPERTIES.has(decl.property)) {
        diagnostics.push(
          createDiagnostic({
            ruleId: NO_LAYOUT_PROPERTY_ANIMATION_ID,
            ctx,
            location: decl.location,
            summary: `Animating layout property "${decl.property}" in @keyframes "${kf.name}" triggers geometry recalculation.`,
            evidence: {
              source: 'keyframes',
              keyframe: kf.name,
              property: decl.property,
            },
          }),
        );
      }
    }
  }

  for (const styleRule of doc.styleRules) {
    if (styleRule.inReducedMotion) {
      continue;
    }
    diagnostics.push(
      ...checkTransitionDeclarations(styleRule.declarations, ctx, styleRule.location, 'style-tag'),
    );
  }

  for (const [el, declarations] of doc.inlineDeclarations) {
    diagnostics.push(
      ...checkTransitionDeclarations(
        declarations,
        ctx,
        getElementLocation(ctx.parsed, el),
        'inline-style',
      ),
    );
  }

  for (const smilEl of doc.smilElements) {
    const attrName = smilEl.attribs['attributeName']?.trim().toLowerCase();
    if (attrName && LAYOUT_PROPERTIES.has(attrName)) {
      diagnostics.push(
        createDiagnostic({
          ruleId: NO_LAYOUT_PROPERTY_ANIMATION_ID,
          ctx,
          location: getElementLocation(ctx.parsed, smilEl),
          summary: `SMIL <${smilEl.name}> animates layout attribute "${attrName}" instead of compositor-only properties.`,
          evidence: {
            source: 'smil',
            tag: smilEl.name,
            attributeName: attrName,
          },
        }),
      );
    }
  }

  return diagnostics;
}

export const LAYOUT_ANIM_RULE: StaticRule = {
  id: NO_LAYOUT_PROPERTY_ANIMATION_ID,
  checkFile: checkNoLayoutPropertyAnimation,
};
