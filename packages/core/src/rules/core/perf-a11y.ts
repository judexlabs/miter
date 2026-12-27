import * as cssTree from '../../css-tree.js';
import type { CssNode } from 'css-tree';
import { type Element, isTag, isText } from 'domhandler';
import type { Diagnostic } from '../../diagnostics.js';
import type { MiterProfile } from '../../types.js';
import {
  createDiagnostic,
  extractUrlFragmentIds,
  getElementLocation,
  getRuleOverride,
  parseCssFragment,
  walkElements,
} from '../helpers.js';
import type { StaticRule, StaticRuleContext } from '../types.js';

const NODE_BUDGET_ID = 'miter/core/node-budget';
const EXPENSIVE_FILTER_ID = 'miter/core/expensive-filter';
const REQUIRE_A11Y_SEMANTICS_ID = 'miter/core/require-a11y-semantics';

const PRIMITIVE_TAGS = new Set([
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
]);

const DEFAULT_NODE_BUDGETS: Record<MiterProfile, number> = {
  icon: 16,
  illustration: 300,
  diagram: 500,
  standalone: 500,
};

const EXPENSIVE_FILTER_PRIMITIVES = new Set([
  'feGaussianBlur',
  'feTurbulence',
  'feDisplacementMap',
]);

const SMIL_TAGS = new Set(['animate', 'animateTransform', 'animateMotion', 'animateColor', 'set']);

const ANIMATION_CSS_PROPS = new Set([
  'animation',
  'animation-name',
  'transition',
  'transition-property',
]);

function hasAnimationDeclaration(nodes: Iterable<CssNode>): boolean {
  for (const node of nodes) {
    if (node.type !== 'Declaration') {
      continue;
    }
    const prop = node.property.toLowerCase();
    if (!ANIMATION_CSS_PROPS.has(prop)) {
      continue;
    }
    const value = cssTree.generate(node.value).trim().toLowerCase();
    if (value !== 'none' && value.length > 0) {
      return true;
    }
  }
  return false;
}

function matchesSubjectCompound(el: Element, compoundNodes: readonly CssNode[]): boolean {
  if (compoundNodes.length === 0) {
    return false;
  }
  const classes = new Set((el.attribs['class'] ?? '').trim().split(/\s+/).filter(Boolean));
  for (const part of compoundNodes) {
    if (part.type === 'TypeSelector') {
      if (part.name !== '*' && part.name !== el.name) {
        return false;
      }
    } else if (part.type === 'IdSelector') {
      if (el.attribs['id'] !== part.name) {
        return false;
      }
    } else if (part.type === 'ClassSelector') {
      if (!classes.has(part.name)) {
        return false;
      }
    } else if (part.type === 'AttributeSelector') {
      const attrName = part.name.name;
      const actual = el.attribs[attrName];
      if (actual === undefined) {
        return false;
      }
      if (part.value !== null && part.matcher === '=') {
        const expected = part.value.type === 'String' ? part.value.value : part.value.name;
        if (actual !== expected) {
          return false;
        }
      }
    }
  }
  return true;
}

function extractSubjectCompound(selector: CssNode): CssNode[] {
  if (selector.type !== 'Selector') {
    return [];
  }
  const nodes: CssNode[] = [];
  selector.children.forEach((child) => {
    nodes.push(child);
  });
  let startIdx = 0;
  for (let i = nodes.length - 1; i >= 0; i -= 1) {
    if (nodes[i]?.type === 'Combinator') {
      startIdx = i + 1;
      break;
    }
  }
  return nodes.slice(startIdx);
}

function collectFilterRefsOnElement(el: Element): string[] {
  const refs = new Set<string>();
  const filterAttr = el.attribs['filter'];
  if (filterAttr) {
    for (const id of extractUrlFragmentIds(filterAttr)) refs.add(id);
  }
  const inlineStyle = el.attribs['style'];
  if (inlineStyle && inlineStyle.trim().length > 0) {
    const { ast: declList } = parseCssFragment(inlineStyle, 'declarationList');
    if (declList) {
      cssTree.walk(declList, {
        visit: 'Declaration',
        enter(decl) {
          if (decl.property.toLowerCase() === 'filter') {
            for (const id of extractUrlFragmentIds(cssTree.generate(decl.value))) refs.add(id);
          }
        },
      });
    }
  }
  return Array.from(refs);
}

function findEnclosingFilterId(el: Element): string | undefined {
  let current: Element | null = el;
  while (current) {
    if (current.name === 'filter') {
      return current.attribs['id']?.trim() || undefined;
    }
    current = current.parent && isTag(current.parent) ? current.parent : null;
  }
  return undefined;
}

function collectAnimatedElementsAndFilterMap(ctx: StaticRuleContext): {
  allElements: Element[];
  animatedElements: Set<Element>;
  cssFilterRefsByElement: Map<Element, Set<string>>;
  filterDefsById: Map<string, Element>;
} {
  const allElements: Element[] = [];
  const byId = new Map<string, Element>();
  const filterDefsById = new Map<string, Element>();
  const animatedElements = new Set<Element>();
  const cssFilterRefsByElement = new Map<Element, Set<string>>();

  walkElements(ctx.parsed.root, (el) => {
    allElements.push(el);
    const id = el.attribs['id']?.trim();
    if (id) {
      byId.set(id, el);
      if (el.name === 'filter') {
        filterDefsById.set(id, el);
      }
    }
  });

  for (const el of allElements) {
    if (SMIL_TAGS.has(el.name)) {
      const href = (el.attribs['href'] ?? el.attribs['xlink:href'])?.trim();
      if (href && href.startsWith('#')) {
        const target = byId.get(href.slice(1));
        if (target) {
          animatedElements.add(target);
        }
      } else if (el.parent && isTag(el.parent)) {
        animatedElements.add(el.parent);
      }
    }

    const inlineStyle = el.attribs['style'];
    if (inlineStyle && inlineStyle.trim().length > 0) {
      const { ast: declList } = parseCssFragment(inlineStyle, 'declarationList');
      if (declList?.type === 'DeclarationList' && hasAnimationDeclaration(declList.children)) {
        animatedElements.add(el);
      }
    }
  }

  for (const styleBlock of ctx.parsed.styles) {
    if (!styleBlock.ast) {
      continue;
    }
    cssTree.walk(styleBlock.ast, {
      visit: 'Rule',
      enter(rule) {
        if (rule.prelude.type !== 'SelectorList') {
          return;
        }
        const isAnimatedRule = hasAnimationDeclaration(rule.block.children);
        const filterIds = new Set<string>();
        rule.block.children.forEach((child) => {
          if (child.type === 'Declaration' && child.property.toLowerCase() === 'filter') {
            for (const id of extractUrlFragmentIds(cssTree.generate(child.value))) {
              filterIds.add(id);
            }
          }
        });
        if (!isAnimatedRule && filterIds.size === 0) {
          return;
        }

        rule.prelude.children.forEach((selector) => {
          const compound = extractSubjectCompound(selector);
          for (const el of allElements) {
            if (!matchesSubjectCompound(el, compound)) {
              continue;
            }
            if (isAnimatedRule) {
              animatedElements.add(el);
            }
            if (filterIds.size > 0) {
              let set = cssFilterRefsByElement.get(el);
              if (!set) {
                set = new Set<string>();
                cssFilterRefsByElement.set(el, set);
              }
              for (const fid of filterIds) {
                set.add(fid);
              }
            }
          }
        });
      },
    });
  }

  return { allElements, animatedElements, cssFilterRefsByElement, filterDefsById };
}

function checkNodeBudget(ctx: StaticRuleContext): Diagnostic[] {
  const maxNodes =
    getRuleOverride(ctx.config, NODE_BUDGET_ID).maxNodes ?? DEFAULT_NODE_BUDGETS[ctx.profile];
  let count = 0;
  walkElements(ctx.parsed.root, (el) => {
    if (PRIMITIVE_TAGS.has(el.name)) {
      count += 1;
    }
  });

  if (count <= maxNodes) {
    return [];
  }

  return [
    createDiagnostic({
      ruleId: NODE_BUDGET_ID,
      ctx,
      location: getElementLocation(ctx.parsed, ctx.parsed.root),
      summary: `SVG contains ${count} geometric primitives, exceeding the ${ctx.profile} budget of ${maxNodes}.`,
      evidence: {
        count,
        maxNodes,
        profile: ctx.profile,
      },
    }),
  ];
}

function collectAnimatedFilterTargets(
  allElements: readonly Element[],
  animatedElements: ReadonlySet<Element>,
  cssFilterRefsByElement: ReadonlyMap<Element, Set<string>>,
  filterDefsById: ReadonlyMap<string, Element>,
): { animatedFilterIds: Set<string>; filterToAnimatedTargets: Map<string, Set<Element>> } {
  const elementFilterRefs = new Map<Element, Set<string>>();
  for (const el of allElements) {
    const refs = new Set<string>(collectFilterRefsOnElement(el));
    const cssRefs = cssFilterRefsByElement.get(el);
    if (cssRefs) {
      for (const id of cssRefs) refs.add(id);
    }
    if (refs.size > 0) elementFilterRefs.set(el, refs);
  }

  const animatedFilterIds = new Set<string>();
  const filterToAnimatedTargets = new Map<string, Set<Element>>();
  const record = (filterId: string, target: Element): void => {
    if (!filterDefsById.has(filterId)) return;
    animatedFilterIds.add(filterId);
    let targets = filterToAnimatedTargets.get(filterId);
    if (!targets) {
      targets = new Set<Element>();
      filterToAnimatedTargets.set(filterId, targets);
    }
    targets.add(target);
  };

  for (const el of animatedElements) {
    const enclosing = findEnclosingFilterId(el);
    if (enclosing) record(enclosing, el);
    for (
      let cur: Element | null = el;
      cur;
      cur = cur.parent && isTag(cur.parent) ? cur.parent : null
    ) {
      const refs = elementFilterRefs.get(cur);
      if (refs) {
        for (const id of refs) record(id, cur);
      }
    }
  }

  for (const [el, refs] of elementFilterRefs) {
    for (
      let cur: Element | null = el;
      cur;
      cur = cur.parent && isTag(cur.parent) ? cur.parent : null
    ) {
      if (animatedElements.has(cur)) {
        for (const id of refs) record(id, el);
        break;
      }
    }
  }

  return { animatedFilterIds, filterToAnimatedTargets };
}

function checkExpensiveFilter(ctx: StaticRuleContext): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const { allElements, animatedElements, cssFilterRefsByElement, filterDefsById } =
    collectAnimatedElementsAndFilterMap(ctx);
  const { animatedFilterIds, filterToAnimatedTargets } = collectAnimatedFilterTargets(
    allElements,
    animatedElements,
    cssFilterRefsByElement,
    filterDefsById,
  );

  const filtersWithExpensivePrimitive = new Set<string>();
  for (const el of allElements) {
    if (!EXPENSIVE_FILTER_PRIMITIVES.has(el.name)) continue;
    const parentFilterId = findEnclosingFilterId(el);
    if (parentFilterId) filtersWithExpensivePrimitive.add(parentFilterId);
    const onAnimatedTarget = parentFilterId !== undefined && animatedFilterIds.has(parentFilterId);
    const severity = ctx.profile === 'icon' || onAnimatedTarget ? 'error' : 'warn';
    diagnostics.push(
      createDiagnostic({
        ruleId: EXPENSIVE_FILTER_ID,
        ctx,
        location: getElementLocation(ctx.parsed, el),
        severityOverride: severity,
        summary: `Expensive filter primitive <${el.name}> detected${onAnimatedTarget ? ' on an animated target' : ''}.`,
        evidence: {
          primitive: el.name,
          filterId: parentFilterId ?? null,
          animatedTarget: onAnimatedTarget,
        },
      }),
    );
  }

  for (const [filterId, targets] of filterToAnimatedTargets) {
    if (filtersWithExpensivePrimitive.has(filterId)) {
      continue;
    }
    for (const target of targets) {
      diagnostics.push(
        createDiagnostic({
          ruleId: EXPENSIVE_FILTER_ID,
          ctx,
          location: getElementLocation(ctx.parsed, target),
          severityOverride: 'error',
          summary: `Filter "#${filterId}" is applied to an animated element.`,
          evidence: {
            filterId,
            animatedTarget: true,
          },
        }),
      );
    }
  }

  return diagnostics;
}

function getElementText(el: Element): string {
  let out = '';
  for (const child of el.children) {
    if (isText(child)) {
      out += child.data;
    } else if (isTag(child)) {
      out += getElementText(child);
    }
  }
  return out;
}

function hasAccessibleName(root: Element): boolean {
  const ariaLabel = root.attribs['aria-label']?.trim();
  if (ariaLabel && ariaLabel.length > 0) {
    return true;
  }

  const labelledBy = root.attribs['aria-labelledby']?.trim();
  if (labelledBy) {
    const ids = new Map<string, Element>();
    walkElements(root, (el) => {
      const id = el.attribs['id']?.trim();
      if (id) {
        ids.set(id, el);
      }
    });
    const tokens = labelledBy.split(/\s+/).filter(Boolean);
    if (
      tokens.some((id) => {
        const ref = ids.get(id);
        return ref !== undefined && getElementText(ref).trim().length > 0;
      })
    ) {
      return true;
    }
  }

  for (const child of root.children) {
    if (isTag(child) && child.name === 'title' && getElementText(child).trim().length > 0) {
      return true;
    }
  }
  return false;
}

function checkRequireA11ySemantics(ctx: StaticRuleContext): Diagnostic[] {
  const { root } = ctx.parsed;
  const ariaHidden = root.attribs['aria-hidden']?.trim().toLowerCase();
  const focusable = root.attribs['focusable']?.trim().toLowerCase();
  const role = root.attribs['role']?.trim().toLowerCase();
  const hasLabel = hasAccessibleName(root);

  if (ctx.profile === 'icon') {
    const isDecorative = ariaHidden === 'true' && focusable === 'false';
    const isInformative = role === 'img' && hasLabel;
    if (isDecorative || isInformative) {
      return [];
    }
    return [
      createDiagnostic({
        ruleId: REQUIRE_A11Y_SEMANTICS_ID,
        ctx,
        location: getElementLocation(ctx.parsed, root),
        summary:
          'Icon <svg> must declare aria-hidden="true" focusable="false" or role="img" with a non-empty <title>/aria-label.',
        evidence: {
          profile: ctx.profile,
          ariaHidden: ariaHidden ?? null,
          focusable: focusable ?? null,
          role: role ?? null,
          hasLabel,
        },
      }),
    ];
  }

  if (role === 'img' && hasLabel) {
    return [];
  }

  return [
    createDiagnostic({
      ruleId: REQUIRE_A11Y_SEMANTICS_ID,
      ctx,
      location: getElementLocation(ctx.parsed, root),
      summary: `${ctx.profile} <svg> must declare role="img" with a non-empty <title> or aria-label.`,
      evidence: {
        profile: ctx.profile,
        role: role ?? null,
        hasLabel,
      },
    }),
  ];
}

export const PERF_A11Y_RULES: readonly StaticRule[] = [
  { id: NODE_BUDGET_ID, checkFile: checkNodeBudget },
  { id: EXPENSIVE_FILTER_ID, checkFile: checkExpensiveFilter },
  { id: REQUIRE_A11Y_SEMANTICS_ID, checkFile: checkRequireA11ySemantics },
];
