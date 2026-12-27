import * as cssTree from '../../css-tree.js';
import type { CssNode, Declaration, Selector } from 'css-tree';
import { type Element, isTag } from 'domhandler';
import type { Diagnostic } from '../../diagnostics.js';
import { createDiagnostic, getElementLocation, parseCssFragment } from '../helpers.js';
import type { StaticRule, StaticRuleContext } from '../types.js';
import { collectStatePseudos } from './selector.js';
import {
  analyzeMotionDocument,
  extractAnimationInfo,
  matchesSelector,
  resolveSmilTarget,
} from './shared.js';

const REQUIRE_REDUCED_MOTION_ID = 'miter/motion/require-reduced-motion';

const ANIMATION_NON_NAME_KEYWORDS = new Set([
  'none',
  'infinite',
  'normal',
  'reverse',
  'alternate',
  'alternate-reverse',
  'forwards',
  'backwards',
  'both',
  'running',
  'paused',
  'linear',
  'ease',
  'ease-in',
  'ease-out',
  'ease-in-out',
  'step-start',
  'step-end',
  'auto',
]);

const TRANSITION_NON_PROP_KEYWORDS = new Set([
  'none',
  'normal',
  'linear',
  'ease',
  'ease-in',
  'ease-out',
  'ease-in-out',
  'step-start',
  'step-end',
  'allow-discrete',
]);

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

function splitCommaItems(decl: Declaration): CssNode[][] {
  const valueNode =
    decl.value.type === 'Raw' ? parseCssFragment(decl.value.value, 'value').ast : decl.value;
  if (!valueNode) {
    return [];
  }
  if (valueNode.type !== 'Value') {
    return [[valueNode]];
  }
  const items: CssNode[][] = [[]];
  valueNode.children.forEach((child) => {
    if (child.type === 'Operator' && child.value === ',') {
      items.push([]);
    } else {
      items[items.length - 1]?.push(child);
    }
  });
  return items.filter((item) => item.length > 0);
}

function isZeroTimeNode(node: CssNode): boolean {
  if (node.type === 'Number') {
    return Number.parseFloat(node.value) === 0;
  }
  if (node.type === 'Dimension') {
    const unit = node.unit.toLowerCase();
    return (unit === 's' || unit === 'ms') && Number.parseFloat(node.value) === 0;
  }
  return false;
}

function isTimeNode(node: CssNode): boolean {
  return (
    (node.type === 'Dimension' &&
      (node.unit.toLowerCase() === 's' || node.unit.toLowerCase() === 'ms')) ||
    (node.type === 'Number' && Number.parseFloat(node.value) === 0)
  );
}

function isAnimationItemDisabled(item: readonly CssNode[]): boolean {
  let hasNoneKeyword = false;
  let hasAnimationName = false;
  let hasPaused = false;
  let firstTimeNode: CssNode | null = null;

  for (const node of item) {
    if (node.type === 'Identifier') {
      const lower = node.name.toLowerCase();
      if (lower === 'none') {
        hasNoneKeyword = true;
      } else if (lower === 'paused') {
        hasPaused = true;
      } else if (!ANIMATION_NON_NAME_KEYWORDS.has(lower)) {
        hasAnimationName = true;
      }
    } else if (firstTimeNode === null && isTimeNode(node)) {
      firstTimeNode = node;
    }
  }

  if (hasPaused) {
    return true;
  }
  if (!hasAnimationName && hasNoneKeyword) {
    return true;
  }
  if (firstTimeNode !== null && isZeroTimeNode(firstTimeNode)) {
    return true;
  }
  return false;
}

function isTransitionItemDisabled(item: readonly CssNode[]): boolean {
  let hasNoneKeyword = false;
  let hasProperty = false;
  let firstTimeNode: CssNode | null = null;

  for (const node of item) {
    if (node.type === 'Identifier') {
      const lower = node.name.toLowerCase();
      if (lower === 'none') {
        hasNoneKeyword = true;
      } else if (!TRANSITION_NON_PROP_KEYWORDS.has(lower)) {
        hasProperty = true;
      }
    } else if (firstTimeNode === null && isTimeNode(node)) {
      firstTimeNode = node;
    }
  }

  if (!hasProperty && hasNoneKeyword) {
    return true;
  }
  if (firstTimeNode !== null && isZeroTimeNode(firstTimeNode)) {
    return true;
  }
  return false;
}

function areAllItemsDisabled(
  decl: Declaration,
  predicate: (item: readonly CssNode[]) => boolean,
): boolean {
  const items = splitCommaItems(decl);
  return items.length > 0 && items.every(predicate);
}

export function collectReducedMotionRules(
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

      if (prop === 'animation') {
        if (areAllItemsDisabled(decl, isAnimationItemDisabled)) {
          disablesAnimation = true;
        }
      } else if (prop === 'animation-name') {
        if (
          areAllItemsDisabled(
            decl,
            (item) =>
              item.length === 1 &&
              item[0]?.type === 'Identifier' &&
              item[0].name.toLowerCase() === 'none',
          )
        ) {
          disablesAnimation = true;
        }
      } else if (prop === 'animation-duration') {
        if (
          areAllItemsDisabled(
            decl,
            (item) => item.length === 1 && item[0] !== undefined && isZeroTimeNode(item[0]),
          )
        ) {
          disablesAnimation = true;
        }
      } else if (prop === 'animation-play-state') {
        if (
          areAllItemsDisabled(
            decl,
            (item) =>
              item.length === 1 &&
              item[0]?.type === 'Identifier' &&
              item[0].name.toLowerCase() === 'paused',
          )
        ) {
          disablesAnimation = true;
        }
      } else if (prop === 'transition') {
        if (areAllItemsDisabled(decl, isTransitionItemDisabled)) {
          disablesTransition = true;
        }
      } else if (prop === 'transition-property') {
        if (
          areAllItemsDisabled(
            decl,
            (item) =>
              item.length === 1 &&
              item[0]?.type === 'Identifier' &&
              item[0].name.toLowerCase() === 'none',
          )
        ) {
          disablesTransition = true;
        }
      } else if (prop === 'transition-duration') {
        if (
          areAllItemsDisabled(
            decl,
            (item) => item.length === 1 && item[0] !== undefined && isZeroTimeNode(item[0]),
          )
        ) {
          disablesTransition = true;
        }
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

function selectorMatchesWithinScope(
  el: Element,
  rmSel: Selector,
  allowedStatePseudos: ReadonlySet<string>,
): boolean {
  if (isUniversalSelector(rmSel)) {
    return true;
  }
  if (allowedStatePseudos.size === 0) {
    return matchesSelector(el, rmSel, { rejectStatePseudos: true });
  }
  if (!matchesSelector(el, rmSel)) {
    return false;
  }
  const rmPseudos = collectStatePseudos(rmSel);
  for (const pseudo of rmPseudos) {
    if (!allowedStatePseudos.has(pseudo)) {
      return false;
    }
  }
  return true;
}

export function isElementCovered(
  el: Element,
  kind: 'animation' | 'transition',
  reducedRules: readonly ReducedMotionRuleInfo[],
  allowedStatePseudos: ReadonlySet<string>,
): boolean {
  return reducedRules.some(
    (rm) =>
      ruleCoversKind(rm, kind) &&
      rm.selectors.some((sel) => selectorMatchesWithinScope(el, sel, allowedStatePseudos)),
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
    if (!rm.hidesElement) {
      return false;
    }
    return rm.selectors.some(
      (sel) =>
        isUniversalSelector(sel) ||
        candidates.some((el) => matchesSelector(el, sel, { rejectStatePseudos: true })),
    );
  });
}

function checkRequireReducedMotion(ctx: StaticRuleContext): Diagnostic[] {
  const doc = analyzeMotionDocument(ctx);
  const reducedRules = collectReducedMotionRules(doc.styleRules);
  const diagnostics: Diagnostic[] = [];
  const noStatePseudos = new Set<string>();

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

    const uncovered = styleRule.selectors.some((animSel) => {
      const animStatePseudos = collectStatePseudos(animSel);
      const matched = doc.allElements.filter((el) => matchesSelector(el, animSel));
      return activeKinds.some((kind) => {
        if (matched.length > 0) {
          return matched.some((el) => !isElementCovered(el, kind, reducedRules, animStatePseudos));
        }
        const selText = cssTree.generate(animSel).trim();
        return !reducedRules.some(
          (rm) =>
            ruleCoversKind(rm, kind) &&
            (rm.selectors.some(isUniversalSelector) || rm.selectorTexts.has(selText)),
        );
      });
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

    if (activeKinds.some((kind) => !isElementCovered(el, kind, reducedRules, noStatePseudos))) {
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
