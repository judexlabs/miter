import * as cssTree from '../css-tree.js';
import type { Selector } from 'css-tree';
import { type Element, isCDATA, isTag } from 'domhandler';
import type { ParsedStyleBlock } from '../parser.js';
import {
  isEffectiveStrokeActive,
  NON_VISUAL_CONTAINERS,
  resolveElementStroke,
  SHAPE_TAGS,
} from '../rules/diagram/non-scaling-stroke.js';
import { collectReducedMotionRules, isElementCovered } from '../rules/motion/reduced-motion.js';
import { collectStatePseudos, matchesSelector } from '../rules/motion/selector.js';
import { analyzeMotionDocument, extractAnimationInfo } from '../rules/motion/shared.js';
import {
  collectTransformMetadata,
  getTransformBoxValue,
  targetsTransform,
} from '../rules/motion/transform-box.js';
import type { StaticRuleContext } from '../rules/types.js';
import { applyTextEdits, type TagSpan, type TextEdit, upsertAttrEdit } from './edits.js';

const SCOPE_ATTR_RE = /^m-[0-9a-f]{6}$/;

function isUniversalSelector(selector: Selector): boolean {
  let count = 0;
  let isStar = false;
  selector.children.forEach((child) => {
    count += 1;
    if (child.type === 'TypeSelector' && child.name === '*') {
      isStar = true;
    }
  });
  return count === 1 && isStar;
}

function buildInsertDeclarationEdit(
  styleBlock: ParsedStyleBlock,
  blockStart: number,
  blockEnd: number,
): TextEdit | null {
  const closeOffset = blockEnd - 1;
  if (closeOffset <= blockStart || styleBlock.cssText[closeOffset] !== '}') {
    return null;
  }
  const inner = styleBlock.cssText.slice(blockStart + 1, closeOffset);
  const trimmed = inner.trimEnd();
  const needsSemi = trimmed.trim().length > 0 && !trimmed.endsWith(';');
  const isMultiline = inner.includes('\n');
  const insertOffset = blockStart + 1 + trimmed.length;
  const sourceOffset = styleBlock.cssOffsetToSourceIndex(insertOffset);

  if (isMultiline) {
    const trailingLines = inner.slice(trimmed.length);
    const closingIndentMatch = /\n([ \t]*)$/.exec(trailingLines);
    const closingIndent = closingIndentMatch?.[1] ?? '    ';
    const declIndent = `${closingIndent}  `;
    const prefix = needsSemi ? ';' : '';
    return {
      start: sourceOffset,
      end: sourceOffset,
      replacement: `${prefix}\n${declIndent}transform-box: fill-box;`,
    };
  }

  const prefix = needsSemi ? '; ' : ' ';
  return {
    start: sourceOffset,
    end: sourceOffset,
    replacement: `${prefix}transform-box: fill-box;`,
  };
}

export function fixRequireTransformBox(ctx: StaticRuleContext): string | null {
  const doc = analyzeMotionDocument(ctx);
  const { transformKeyframes, effectiveTransformBox, elementsWithTransformDecl } =
    collectTransformMetadata(doc);
  const edits: TextEdit[] = [];

  for (const styleRule of doc.styleRules) {
    if (styleRule.inReducedMotion || styleRule.selectors.length !== 1) {
      continue;
    }
    const onlySelector = styleRule.selectors[0];
    if (!onlySelector || isUniversalSelector(onlySelector)) {
      continue;
    }
    if (getTransformBoxValue(styleRule.declarations) !== null) {
      continue;
    }

    const matchedElements = doc.allElements.filter((el) => matchesSelector(el, onlySelector));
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
    if (matchedElements.some((el) => effectiveTransformBox.has(el))) {
      continue;
    }

    const blockLoc = styleRule.rule.block.loc;
    if (!blockLoc) {
      continue;
    }
    const edit = buildInsertDeclarationEdit(
      styleRule.styleBlock,
      blockLoc.start.offset,
      blockLoc.end.offset,
    );
    if (edit) {
      edits.push(edit);
    }
  }

  if (edits.length === 0) {
    return null;
  }
  return applyTextEdits(ctx.parsed.source, edits);
}

function stripStatePseudos(selector: Selector): string {
  const cloned = cssTree.parse(cssTree.generate(selector), { context: 'selector' }) as Selector;
  const statePseudos = collectStatePseudos(cloned);
  if (statePseudos.size === 0) {
    return cssTree.generate(cloned).trim();
  }
  cssTree.walk(cloned, {
    visit: 'PseudoClassSelector',
    enter(node, item, list) {
      if (statePseudos.has(node.name.toLowerCase()) && list) {
        list.remove(item);
      }
    },
  });
  const text = cssTree.generate(cloned).trim();
  return text.length > 0 ? text : cssTree.generate(selector).trim();
}

const ROOT_SELECTOR_RE = /^(?:svg|:root)(?=[\s.#[:>+~]|$)/i;

function toScopedSelector(scopeAttr: string, selectorText: string): string {
  const prefix = `svg[data-miter-scope="${scopeAttr}"]`;
  const trimmed = selectorText.trim();
  if (ROOT_SELECTOR_RE.test(trimmed)) {
    return trimmed.replace(ROOT_SELECTOR_RE, prefix);
  }
  return `${prefix} ${trimmed}`;
}

function selectorForElement(el: Element, root: Element, scopeAttr: string): string {
  const prefix = `svg[data-miter-scope="${scopeAttr}"]`;
  if (el === root) {
    return prefix;
  }
  const id = el.attribs['id']?.trim();
  if (id) {
    return `${prefix} #${id}`;
  }
  const firstClass = el.attribs['class']?.trim().split(/\s+/)[0];
  if (firstClass) {
    return `${prefix} .${firstClass}`;
  }
  return `${prefix} ${el.name}`;
}

interface ScopedOverride {
  animation: boolean;
  transition: boolean;
  important: boolean;
}

function findStyleInsertPoint(source: string, styleBlock: ParsedStyleBlock): number | null {
  for (let i = styleBlock.element.children.length - 1; i >= 0; i -= 1) {
    const child = styleBlock.element.children[i];
    if (child && isCDATA(child) && child.endIndex !== null) {
      const closeIdx = source.lastIndexOf(']]>', child.endIndex);
      if (closeIdx !== -1) {
        return closeIdx;
      }
    }
  }
  const closeTagIdx = source.lastIndexOf('</style', styleBlock.element.endIndex ?? source.length);
  if (closeTagIdx !== -1) {
    return closeTagIdx;
  }
  return null;
}

export function fixRequireReducedMotion(
  ctx: StaticRuleContext,
  tagSpans: ReadonlyMap<number, TagSpan>,
  hash6: string,
): string | null {
  const doc = analyzeMotionDocument(ctx);
  const reducedRules = collectReducedMotionRules(doc.styleRules);
  const existingScope = ctx.parsed.root.attribs['data-miter-scope']?.trim();
  const scopeAttr =
    existingScope && SCOPE_ATTR_RE.test(existingScope) ? existingScope : `m-${hash6}`;
  const overrides = new Map<string, ScopedOverride>();

  const recordOverride = (
    selector: string,
    kind: 'animation' | 'transition',
    important: boolean,
  ): void => {
    const current = overrides.get(selector) ?? {
      animation: false,
      transition: false,
      important: false,
    };
    if (kind === 'animation') {
      current.animation = true;
    } else {
      current.transition = true;
    }
    if (important) {
      current.important = true;
    }
    overrides.set(selector, current);
  };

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

    for (const animSel of styleRule.selectors) {
      const matched = doc.allElements.filter((el) => matchesSelector(el, animSel));
      if (matched.length === 0) {
        continue;
      }
      const allowedStatePseudos = collectStatePseudos(animSel);
      const scopedSel = toScopedSelector(scopeAttr, stripStatePseudos(animSel));
      for (const kind of activeKinds) {
        if (matched.some((el) => !isElementCovered(el, kind, reducedRules, allowedStatePseudos))) {
          recordOverride(scopedSel, kind, false);
        }
      }
    }
  }

  const noStatePseudos = new Set<string>();
  for (const [el, declarations] of doc.inlineDeclarations) {
    const info = extractAnimationInfo(declarations);
    const activeKinds: Array<'animation' | 'transition'> = [];
    if (info.hasAnimation) activeKinds.push('animation');
    if (info.hasTransition) activeKinds.push('transition');
    if (activeKinds.length === 0) {
      continue;
    }

    for (const kind of activeKinds) {
      if (!isElementCovered(el, kind, reducedRules, noStatePseudos)) {
        recordOverride(selectorForElement(el, ctx.parsed.root, scopeAttr), kind, true);
      }
    }
  }

  if (overrides.size === 0) {
    return null;
  }

  const ruleLines: string[] = [];
  for (const [selector, spec] of overrides) {
    const decls: string[] = [];
    const suffix = spec.important ? ' !important' : '';
    if (spec.animation) {
      decls.push(`animation: none${suffix};`);
    }
    if (spec.transition) {
      decls.push(`transition: none${suffix};`);
    }
    ruleLines.push(`    ${selector} { ${decls.join(' ')} }`);
  }

  const mediaBlock = `@media (prefers-reduced-motion: reduce) {\n${ruleLines.join('\n')}\n  }`;
  const edits: TextEdit[] = [];

  if (
    ctx.parsed.root.startIndex !== null &&
    (!existingScope || !SCOPE_ATTR_RE.test(existingScope))
  ) {
    const rootSpan = tagSpans.get(ctx.parsed.root.startIndex);
    if (rootSpan) {
      edits.push(upsertAttrEdit(ctx.parsed.source, rootSpan, 'data-miter-scope', scopeAttr));
    }
  }

  const lastStyle = ctx.parsed.styles[ctx.parsed.styles.length - 1];
  if (lastStyle) {
    const insertAt = findStyleInsertPoint(ctx.parsed.source, lastStyle);
    if (insertAt === null) {
      return null;
    }
    const before = ctx.parsed.source.slice(0, insertAt);
    const lead = before.endsWith('\n') ? '  ' : before.trimEnd().endsWith('\n') ? '' : '\n  ';
    edits.push({
      start: insertAt,
      end: insertAt,
      replacement: `${lead}${mediaBlock}\n  `,
    });
  } else if (ctx.parsed.root.startIndex !== null) {
    const rootSpan = tagSpans.get(ctx.parsed.root.startIndex);
    if (!rootSpan || rootSpan.selfClosing) {
      return null;
    }
    const insertAt = rootSpan.openTagEndIndex + 1;
    edits.push({
      start: insertAt,
      end: insertAt,
      replacement: `\n  <style>\n  ${mediaBlock}\n  </style>`,
    });
  } else {
    return null;
  }

  return applyTextEdits(ctx.parsed.source, edits);
}

function hasCssVectorEffectOverride(
  el: Element,
  doc: ReturnType<typeof analyzeMotionDocument>,
): boolean {
  for (const styleRule of doc.styleRules) {
    if (styleRule.inReducedMotion) {
      continue;
    }
    if (
      styleRule.selectors.some((sel) => matchesSelector(el, sel, { rejectStatePseudos: true })) &&
      styleRule.declarations.some((decl) => decl.property.toLowerCase() === 'vector-effect')
    ) {
      return true;
    }
  }
  const inlineDecls = doc.inlineDeclarations.get(el);
  return (
    inlineDecls !== undefined &&
    inlineDecls.some((decl) => decl.property.toLowerCase() === 'vector-effect')
  );
}

export function fixNonScalingStroke(
  ctx: StaticRuleContext,
  tagSpans: ReadonlyMap<number, TagSpan>,
): string | null {
  if (ctx.profile !== 'diagram') {
    return null;
  }

  const doc = analyzeMotionDocument(ctx);
  const edits: TextEdit[] = [];

  const visit = (
    el: Element,
    inherited: { stroke: string | null; strokeWidth: string | null; vectorEffect: string | null },
    insideClipOrMask: boolean,
  ): void => {
    const nextClipOrMask = insideClipOrMask || NON_VISUAL_CONTAINERS.has(el.name);
    const effective = resolveElementStroke(el, inherited, doc.styleRules, doc.inlineDeclarations);

    if (
      !nextClipOrMask &&
      SHAPE_TAGS.has(el.name) &&
      isEffectiveStrokeActive(effective) &&
      effective.vectorEffect?.trim().toLowerCase() !== 'non-scaling-stroke' &&
      !hasCssVectorEffectOverride(el, doc) &&
      el.startIndex !== null
    ) {
      const span = tagSpans.get(el.startIndex);
      if (span) {
        edits.push(upsertAttrEdit(ctx.parsed.source, span, 'vector-effect', 'non-scaling-stroke'));
      }
    }

    for (const child of el.children) {
      if (isTag(child)) {
        visit(child, effective, nextClipOrMask);
      }
    }
  };

  visit(ctx.parsed.root, { stroke: null, strokeWidth: null, vectorEffect: null }, false);

  if (edits.length === 0) {
    return null;
  }
  return applyTextEdits(ctx.parsed.source, edits);
}
