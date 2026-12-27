import * as cssTree from '../../css-tree.js';
import type { Atrule, CssNode, Declaration, Rule, Selector } from 'css-tree';
import { type Element, isTag } from 'domhandler';
import type { DiagnosticLocation } from '../../diagnostics.js';
import type { ParsedStyleBlock } from '../../parser.js';
import { parseCssFragment, walkElements } from '../helpers.js';
import type { StaticRuleContext } from '../types.js';

export { matchesSelector } from './selector.js';

const SMIL_TAGS = new Set(['animate', 'animateTransform', 'animateMotion', 'animateColor', 'set']);

export interface ParsedStyleRule {
  rule: Rule;
  selectors: Selector[];
  declarations: Declaration[];
  inReducedMotion: boolean;
  styleBlock: ParsedStyleBlock;
  location: DiagnosticLocation;
}

interface KeyframeBlock {
  name: string;
  declarations: Array<{
    declaration: Declaration;
    property: string;
    valueNode: CssNode | null;
    valueText: string;
    location: DiagnosticLocation;
  }>;
}

export interface MotionDocument {
  allElements: Element[];
  byId: Map<string, Element>;
  smilElements: Element[];
  inlineDeclarations: Map<Element, Declaration[]>;
  styleRules: ParsedStyleRule[];
  keyframes: Map<string, KeyframeBlock>;
  hasReducedMotionMedia: boolean;
}

const ANIMATION_KEYWORDS = new Set([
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

const TRANSITION_KEYWORDS = new Set([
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

function parseDeclValue(decl: Declaration): CssNode | null {
  if (decl.value.type === 'Raw') {
    return parseCssFragment(decl.value.value, 'value').ast;
  }
  return decl.value;
}

function splitCommaItems(valueNode: CssNode): CssNode[][] {
  const items: CssNode[][] = [[]];
  if (valueNode.type !== 'Value') {
    return [[valueNode]];
  }
  valueNode.children.forEach((child) => {
    if (child.type === 'Operator' && child.value === ',') {
      items.push([]);
    } else {
      items[items.length - 1]?.push(child);
    }
  });
  return items.filter((item) => item.length > 0);
}

export function extractAnimationInfo(declarations: readonly Declaration[]): {
  hasAnimation: boolean;
  animationNames: string[];
  isInfinite: boolean;
  hasTransition: boolean;
  transitionProps: string[];
} {
  let hasAnimation = false;
  let isInfinite = false;
  let hasTransition = false;
  const animationNames = new Set<string>();
  const transitionProps = new Set<string>();

  for (const decl of declarations) {
    const prop = decl.property.toLowerCase();
    const valueNode = parseDeclValue(decl);
    if (!valueNode) {
      continue;
    }
    const rawText = cssTree.generate(decl.value).trim().toLowerCase();

    if (prop === 'animation' || prop === 'animation-name') {
      if (rawText !== 'none' && rawText.length > 0) {
        hasAnimation = true;
      }
      for (const item of splitCommaItems(valueNode)) {
        for (const node of item) {
          if (node.type !== 'Identifier') {
            continue;
          }
          const lower = node.name.toLowerCase();
          if (prop === 'animation' && lower === 'infinite') {
            isInfinite = true;
          }
          if (!ANIMATION_KEYWORDS.has(lower)) {
            animationNames.add(node.name);
          }
        }
      }
    } else if (prop === 'animation-iteration-count') {
      if (/\binfinite\b/i.test(rawText)) {
        isInfinite = true;
      }
    } else if (prop === 'transition' || prop === 'transition-property') {
      if (rawText !== 'none' && rawText.length > 0) {
        hasTransition = true;
      }
      for (const item of splitCommaItems(valueNode)) {
        let sawProp = false;
        for (const node of item) {
          if (node.type !== 'Identifier') {
            continue;
          }
          const lower = node.name.toLowerCase();
          if (!TRANSITION_KEYWORDS.has(lower)) {
            transitionProps.add(lower);
            sawProp = true;
          }
        }
        if (prop === 'transition' && !sawProp && rawText !== 'none') {
          transitionProps.add('all');
        }
      }
    }
  }

  return {
    hasAnimation,
    animationNames: Array.from(animationNames),
    isInfinite,
    hasTransition,
    transitionProps: Array.from(transitionProps),
  };
}

function isReducedMotionMedia(atrule: Atrule): boolean {
  if (atrule.name.toLowerCase() !== 'media' || !atrule.prelude) {
    return false;
  }
  if (atrule.prelude.type === 'Raw') {
    return /prefers-reduced-motion\s*:\s*reduce/i.test(atrule.prelude.value);
  }
  let found = false;
  cssTree.walk(atrule.prelude, {
    visit: 'Feature',
    enter(feature) {
      if (
        feature.name.toLowerCase() === 'prefers-reduced-motion' &&
        feature.value !== null &&
        cssTree.generate(feature.value).trim().toLowerCase() === 'reduce'
      ) {
        found = true;
      }
    },
  });
  return found;
}

function extractKeyframeName(atrule: Atrule): string | null {
  if (!atrule.prelude) {
    return null;
  }
  if (atrule.prelude.type === 'Raw') {
    const trimmed = atrule.prelude.value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  let name: string | null = null;
  cssTree.walk(atrule.prelude, {
    enter(node: CssNode) {
      if (node.type === 'Identifier') {
        name = node.name;
        return cssTree.walk.break;
      }
      if (node.type === 'String') {
        name = node.value;
        return cssTree.walk.break;
      }
      return undefined;
    },
  });
  return name;
}

function styleOffsetToLocation(
  ctx: StaticRuleContext,
  styleBlock: ParsedStyleBlock,
  offset: number,
): DiagnosticLocation {
  const pos = ctx.parsed.indexToLineCol(styleBlock.cssOffsetToSourceIndex(offset));
  return { line: pos.line, column: pos.column, selector: 'style' };
}

function parseInlineDeclarations(el: Element): Declaration[] {
  const inlineStyle = el.attribs['style'];
  if (!inlineStyle || inlineStyle.trim().length === 0) {
    return [];
  }
  const { ast } = parseCssFragment(inlineStyle, 'declarationList');
  if (!ast || ast.type !== 'DeclarationList') {
    return [];
  }
  const declarations: Declaration[] = [];
  ast.children.forEach((child) => {
    if (child.type === 'Declaration') {
      declarations.push(child);
    }
  });
  return declarations;
}

export function analyzeMotionDocument(ctx: StaticRuleContext): MotionDocument {
  const allElements: Element[] = [];
  const byId = new Map<string, Element>();
  const smilElements: Element[] = [];
  const inlineDeclarations = new Map<Element, Declaration[]>();

  walkElements(ctx.parsed.root, (el) => {
    allElements.push(el);
    const id = el.attribs['id']?.trim();
    if (id) {
      byId.set(id, el);
    }
    if (SMIL_TAGS.has(el.name)) {
      smilElements.push(el);
    }
    const inlineDecls = parseInlineDeclarations(el);
    if (inlineDecls.length > 0) {
      inlineDeclarations.set(el, inlineDecls);
    }
  });

  const styleRules: ParsedStyleRule[] = [];
  const keyframes = new Map<string, KeyframeBlock>();
  let hasReducedMotionMedia = false;

  for (const styleBlock of ctx.parsed.styles) {
    if (!styleBlock.ast) {
      continue;
    }
    let reducedDepth = 0;

    cssTree.walk(styleBlock.ast, {
      enter(node: CssNode) {
        if (node.type === 'Atrule') {
          const atName = node.name.toLowerCase();
          if (atName.endsWith('keyframes')) {
            const kfName = extractKeyframeName(node);
            if (kfName && node.block) {
              const declarations: KeyframeBlock['declarations'] = [];
              cssTree.walk(node.block, {
                visit: 'Declaration',
                enter(decl) {
                  declarations.push({
                    declaration: decl,
                    property: decl.property.toLowerCase(),
                    valueNode: parseDeclValue(decl),
                    valueText: cssTree.generate(decl.value).trim(),
                    location: styleOffsetToLocation(
                      ctx,
                      styleBlock,
                      decl.loc?.start.offset ?? node.loc?.start.offset ?? 0,
                    ),
                  });
                },
              });
              keyframes.set(kfName, { name: kfName, declarations });
            }
            return cssTree.walk.skip;
          }
          if (isReducedMotionMedia(node)) {
            hasReducedMotionMedia = true;
            reducedDepth += 1;
          }
        } else if (node.type === 'Rule') {
          if (node.prelude.type !== 'SelectorList') {
            return cssTree.walk.skip;
          }
          const selectors: Selector[] = [];
          node.prelude.children.forEach((child: CssNode) => {
            if (child.type === 'Selector') {
              selectors.push(child);
            }
          });
          const declarations: Declaration[] = [];
          node.block.children.forEach((child: CssNode) => {
            if (child.type === 'Declaration') {
              declarations.push(child);
            }
          });
          styleRules.push({
            rule: node,
            selectors,
            declarations,
            inReducedMotion: reducedDepth > 0,
            styleBlock,
            location: styleOffsetToLocation(ctx, styleBlock, node.loc?.start.offset ?? 0),
          });
          return cssTree.walk.skip;
        }
        return undefined;
      },
      leave(node: CssNode) {
        if (node.type === 'Atrule' && isReducedMotionMedia(node)) {
          reducedDepth = Math.max(0, reducedDepth - 1);
        }
      },
    });
  }

  return {
    allElements,
    byId,
    smilElements,
    inlineDeclarations,
    styleRules,
    keyframes,
    hasReducedMotionMedia,
  };
}

export function resolveSmilTarget(
  smilEl: Element,
  byId: ReadonlyMap<string, Element>,
): Element | null {
  const href = (smilEl.attribs['href'] ?? smilEl.attribs['xlink:href'])?.trim();
  if (href && href.startsWith('#')) {
    return byId.get(href.slice(1)) ?? null;
  }
  return smilEl.parent && isTag(smilEl.parent) ? smilEl.parent : null;
}
