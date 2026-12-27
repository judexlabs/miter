import * as cssTree from '../../css-tree.js';
import type { CssNode, Selector } from 'css-tree';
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

const NO_UNBOUNDED_INFINITE_LOOP_ID = 'miter/motion/no-unbounded-infinite-loop';

const INTERACTION_PSEUDOS = new Set(['hover', 'focus', 'focus-visible', 'focus-within', 'active']);

const EVENT_BEGIN_TOKENS = new Set(['mouseover', 'mouseenter', 'focus', 'focusin', 'click']);

function hasAmbientOptIn(el: Element): boolean {
  let cur: Element | null = el;
  while (cur) {
    if (cur.attribs['data-motion']?.trim().toLowerCase() === 'ambient') {
      return true;
    }
    cur = cur.parent && isTag(cur.parent) ? cur.parent : null;
  }
  return false;
}

function isInteractionScopedSelector(selector: Selector): boolean {
  let scoped = false;
  cssTree.walk(selector, {
    enter(node: CssNode) {
      if (scoped) {
        return cssTree.walk.break;
      }
      if (node.type === 'PseudoClassSelector' && INTERACTION_PSEUDOS.has(node.name.toLowerCase())) {
        scoped = true;
        return cssTree.walk.break;
      }
      if (node.type === 'AttributeSelector') {
        const attr = node.name.name.toLowerCase();
        if (attr === 'data-state' || attr.startsWith('data-state-') || attr.startsWith('aria-')) {
          scoped = true;
          return cssTree.walk.break;
        }
        if (
          attr === 'data-motion' &&
          node.value !== null &&
          (node.value.type === 'String' ? node.value.value : node.value.name).toLowerCase() ===
            'ambient'
        ) {
          scoped = true;
          return cssTree.walk.break;
        }
      }
      return undefined;
    },
  });
  return scoped;
}

function isEventTriggeredBegin(beginAttr: string | undefined): boolean {
  if (!beginAttr || beginAttr.trim().length === 0) {
    return false;
  }
  const parts = beginAttr
    .split(';')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  if (parts.length === 0) {
    return false;
  }
  return parts.every((part) => {
    const eventPart = part.includes('.') ? (part.split('.').pop() ?? '') : part;
    return EVENT_BEGIN_TOKENS.has(eventPart);
  });
}

function checkNoUnboundedInfiniteLoop(ctx: StaticRuleContext): Diagnostic[] {
  if (ctx.profile !== 'icon') {
    return [];
  }

  const doc = analyzeMotionDocument(ctx);
  const diagnostics: Diagnostic[] = [];

  for (const styleRule of doc.styleRules) {
    if (styleRule.inReducedMotion) {
      continue;
    }
    const info = extractAnimationInfo(styleRule.declarations);
    if (!info.hasAnimation || !info.isInfinite) {
      continue;
    }

    const unboundedSelector = styleRule.selectors.find((selector) => {
      if (isInteractionScopedSelector(selector)) {
        return false;
      }
      const matched = doc.allElements.filter((el) => matchesSelector(el, selector));
      if (matched.length > 0 && matched.every((el) => hasAmbientOptIn(el))) {
        return false;
      }
      return true;
    });

    if (unboundedSelector) {
      diagnostics.push(
        createDiagnostic({
          ruleId: NO_UNBOUNDED_INFINITE_LOOP_ID,
          ctx,
          location: styleRule.location,
          summary:
            'Icon runs an unconditional infinite CSS animation without interaction scoping or data-motion="ambient".',
          evidence: {
            source: 'style-tag',
            selector: cssTree.generate(unboundedSelector),
          },
        }),
      );
    }
  }

  for (const [el, declarations] of doc.inlineDeclarations) {
    const info = extractAnimationInfo(declarations);
    if (info.hasAnimation && info.isInfinite && !hasAmbientOptIn(el)) {
      diagnostics.push(
        createDiagnostic({
          ruleId: NO_UNBOUNDED_INFINITE_LOOP_ID,
          ctx,
          location: getElementLocation(ctx.parsed, el),
          summary:
            'Icon element runs an unconditional infinite inline animation without data-motion="ambient".',
          evidence: {
            source: 'inline-style',
          },
        }),
      );
    }
  }

  for (const smilEl of doc.smilElements) {
    if (smilEl.attribs['repeatCount']?.trim().toLowerCase() !== 'indefinite') {
      continue;
    }
    if (isEventTriggeredBegin(smilEl.attribs['begin'])) {
      continue;
    }
    const target = resolveSmilTarget(smilEl, doc.byId);
    if (hasAmbientOptIn(smilEl) || (target !== null && hasAmbientOptIn(target))) {
      continue;
    }
    diagnostics.push(
      createDiagnostic({
        ruleId: NO_UNBOUNDED_INFINITE_LOOP_ID,
        ctx,
        location: getElementLocation(ctx.parsed, smilEl),
        summary:
          'Icon SMIL animation uses repeatCount="indefinite" without interaction trigger or data-motion="ambient".',
        evidence: {
          source: 'smil',
          tag: smilEl.name,
        },
      }),
    );
  }

  return diagnostics;
}

export const INFINITE_LOOP_RULE: StaticRule = {
  id: NO_UNBOUNDED_INFINITE_LOOP_ID,
  checkFile: checkNoUnboundedInfiniteLoop,
};
