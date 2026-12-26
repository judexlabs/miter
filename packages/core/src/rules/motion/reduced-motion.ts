import * as cssTree from 'css-tree';
import type { Selector } from 'css-tree';
import { type Element, isTag } from 'domhandler';
import type { Diagnostic } from '../../diagnostics.js';
import { createDiagnostic, getElementLocation } from '../helpers.js';
import type { StaticRule, StaticRuleContext } from '../types.js';
import {
  analyzeMotionDocument,
  extractAnimationInfo,
  matchesSelector,
  resolveSmilTarget,
} from './shared.js';

const REQUIRE_REDUCED_MOTION_ID = 'miter/motion/require-reduced-motion';

interface ReducedMotionRuleInfo {
  selectors: Selector[];
  selectorTexts: Set<string>;
  disablesAnimation: boolean;
  disablesTransition: boolean;
  hidesElement: boolean;
}

function isUniversalSelector(selector: Selector): boolean {
  let hasSingleStar = false;
  let count = 0;
  selector.children.forEach((child) => {
    count += 1;
    if (child.type === 'TypeSelector' && child.name === '*') {
      hasSingleStar = true;
    }
  });
  return count === 1 && hasSingleStar;
}

function collectReducedMotionRules(
  styleRules: ReturnType<typeof analyzeMotionDocument>['styleRules'],
): ReducedMotionRuleInfo[] {
  const result: ReducedMotionRuleInfo[] = [];

  for (const styleRule of styleRules) {
    if (!styleRule.inReducedMotion) {
      continue;
    }
    let disablesAnimation = false;
    let disablesTransition = false;
    let hidesElement = false;

    for (const decl of styleRule.declarations) {
      const prop = decl.property.toLowerCase();
      const val = cssTree.generate(decl.value).trim().toLowerCase();
      if (
        (prop === 'animation' &&
          (val === 'none' || val.startsWith('none ') || val.includes(' none'))) ||
        (prop === 'animation-name' && val === 'none') ||
        (prop === 'animation-duration' && (val === '0s' || val === '0ms' || val === '0')) ||
        (prop === 'animation-play-state' && val === 'paused')
      ) {
        disablesAnimation = true;
      } else if (
        (prop === 'transition' && (val === 'none' || val.startsWith('none '))) ||
        (prop === 'transition-property' && val === 'none') ||
        (prop === 'transition-duration' && (val === '0s' || val === '0ms' || val === '0'))
      ) {
        disablesTransition = true;
      } else if (
        (prop === 'display' && val === 'none') ||
        (prop === 'visibility' && val === 'hidden')
      ) {
        hidesElement = true;
      }
    }

    if (disablesAnimation || disablesTransition || hidesElement) {
      result.push({
        selectors: styleRule.selectors,
        selectorTexts: new Set(styleRule.selectors.map((sel) => cssTree.generate(sel).trim())),
        disablesAnimation,
        disablesTransition,
        hidesElement,
      });
    }
  }

  return result;
}

function ruleCoversKind(rm: ReducedMotionRuleInfo, kind: 'animation' | 'transition'): boolean {
  return kind === 'animation'
    ? rm.disablesAnimation || rm.hidesElement
    : rm.disablesTransition || rm.hidesElement;
}

function isElementCovered(
  el: Element,
  kind: 'animation' | 'transition',
  reducedRules: readonly ReducedMotionRuleInfo[],
): boolean {
  return reducedRules.some(
    (rm) =>
      ruleCoversKind(rm, kind) &&
      rm.selectors.some((sel) => isUniversalSelector(sel) || matchesSelector(el, sel)),
  );
}

function isSmilCovered(
  smilEl: Element,
  target: Element | null,
  reducedRules: readonly ReducedMotionRuleInfo[],
): boolean {
  const candidates: Element[] = [];
  for (
    let cur: Element | null = smilEl;
    cur;
    cur = cur.parent && isTag(cur.parent) ? cur.parent : null
  ) {
    candidates.push(cur);
  }
  if (target) {
    for (
      let cur: Element | null = target;
      cur;
      cur = cur.parent && isTag(cur.parent) ? cur.parent : null
    ) {
      if (!candidates.includes(cur)) {
        candidates.push(cur);
      }
    }
  }

  return reducedRules.some((rm) => {
    if (!rm.hidesElement && !rm.disablesAnimation) {
      return false;
    }
    return rm.selectors.some(
      (sel) => isUniversalSelector(sel) || candidates.some((el) => matchesSelector(el, sel)),
    );
  });
}

function checkRequireReducedMotion(ctx: StaticRuleContext): Diagnostic[] {
  const doc = analyzeMotionDocument(ctx);
  const reducedRules = collectReducedMotionRules(doc.styleRules);
  const diagnostics: Diagnostic[] = [];

  for (const styleRule of doc.styleRules) {
    if (styleRule.inReducedMotion) {
      continue;
    }
    const info = extractAnimationInfo(styleRule.declarations);
    const activeKinds: Array<'animation' | 'transition'> = [];
    if (info.hasAnimation) activeKinds.push('animation');
    if (info.hasTransition) activeKinds.push('transition');
    if (activeKinds.length === 0) {
      continue;
    }

    const matched = doc.allElements.filter((el) =>
      styleRule.selectors.some((sel) => matchesSelector(el, sel)),
    );

    const uncovered = activeKinds.some((kind) => {
      if (matched.length > 0) {
        return matched.some((el) => !isElementCovered(el, kind, reducedRules));
      }
      const ruleSelectorTexts = styleRule.selectors.map((sel) => cssTree.generate(sel).trim());
      return !reducedRules.some(
        (rm) =>
          ruleCoversKind(rm, kind) &&
          (rm.selectors.some(isUniversalSelector) ||
            ruleSelectorTexts.every((text) => rm.selectorTexts.has(text))),
      );
    });

    if (uncovered) {
      diagnostics.push(
        createDiagnostic({
          ruleId: REQUIRE_REDUCED_MOTION_ID,
          ctx,
          location: styleRule.location,
          summary:
            'CSS animation/transition lacks @media (prefers-reduced-motion: reduce) coverage for its target.',
          evidence: {
            source: 'style-tag',
            selector: cssTree.generate(styleRule.rule.prelude),
            kinds: activeKinds,
          },
        }),
      );
    }
  }

  for (const [el, declarations] of doc.inlineDeclarations) {
    const info = extractAnimationInfo(declarations);
    const activeKinds: Array<'animation' | 'transition'> = [];
    if (info.hasAnimation) activeKinds.push('animation');
    if (info.hasTransition) activeKinds.push('transition');
    if (activeKinds.length === 0) {
      continue;
    }

    if (activeKinds.some((kind) => !isElementCovered(el, kind, reducedRules))) {
      diagnostics.push(
        createDiagnostic({
          ruleId: REQUIRE_REDUCED_MOTION_ID,
          ctx,
          location: getElementLocation(ctx.parsed, el),
          summary:
            'Inline CSS animation/transition lacks @media (prefers-reduced-motion: reduce) coverage.',
          evidence: {
            source: 'inline-style',
            kinds: activeKinds,
          },
        }),
      );
    }
  }

  for (const smilEl of doc.smilElements) {
    const target = resolveSmilTarget(smilEl, doc.byId);
    if (!isSmilCovered(smilEl, target, reducedRules)) {
      diagnostics.push(
        createDiagnostic({
          ruleId: REQUIRE_REDUCED_MOTION_ID,
          ctx,
          location: getElementLocation(ctx.parsed, smilEl),
          summary:
            'SMIL animation lacks @media (prefers-reduced-motion: reduce) coverage (e.g., .motion-only { display: none; }).',
          evidence: {
            source: 'smil',
            tag: smilEl.name,
          },
        }),
      );
    }
  }

  return diagnostics;
}

export const REDUCED_MOTION_RULE: StaticRule = {
  id: REQUIRE_REDUCED_MOTION_ID,
  checkFile: checkRequireReducedMotion,
};
