import * as cssTree from '../../css-tree.js';
import type { CssNode, Selector } from 'css-tree';
import { type Element, isTag } from 'domhandler';

const STATE_PSEUDO_CLASSES = new Set([
  'hover',
  'focus',
  'focus-visible',
  'focus-within',
  'active',
  'visited',
  'link',
  'any-link',
  'target',
  'disabled',
  'enabled',
  'checked',
  'indeterminate',
  'valid',
  'invalid',
  'required',
  'optional',
  'read-only',
  'read-write',
  'placeholder-shown',
  'autofill',
  'user-valid',
  'user-invalid',
]);

interface MatchSelectorOptions {
  rejectStatePseudos?: boolean;
}

interface SelectorSegment {
  compound: CssNode[];
  combinatorToNext: string | null;
}

function matchesAttribute(
  el: Element,
  node: Extract<CssNode, { type: 'AttributeSelector' }>,
): boolean {
  const attrName = node.name.name;
  const actual = el.attribs[attrName];
  if (actual === undefined) {
    return false;
  }
  if (node.value === null) {
    return true;
  }
  const expectedRaw = node.value.type === 'String' ? node.value.value : node.value.name;
  const caseInsensitive = node.flags?.toLowerCase() === 'i';
  const lhs = caseInsensitive ? actual.toLowerCase() : actual;
  const rhs = caseInsensitive ? expectedRaw.toLowerCase() : expectedRaw;

  switch (node.matcher) {
    case '=':
      return lhs === rhs;
    case '~=':
      return rhs.length > 0 && lhs.trim().split(/\s+/).includes(rhs);
    case '|=':
      return lhs === rhs || lhs.startsWith(`${rhs}-`);
    case '^=':
      return rhs.length > 0 && lhs.startsWith(rhs);
    case '$=':
      return rhs.length > 0 && lhs.endsWith(rhs);
    case '*=':
      return rhs.length > 0 && lhs.includes(rhs);
    default:
      return true;
  }
}

function matchesCompound(el: Element, nodes: readonly CssNode[]): boolean {
  if (nodes.length === 0) {
    return false;
  }
  const classes = new Set((el.attribs['class'] ?? '').trim().split(/\s+/).filter(Boolean));
  for (const part of nodes) {
    if (part.type === 'TypeSelector') {
      if (part.name !== '*' && part.name.toLowerCase() !== el.name.toLowerCase()) {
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
      if (!matchesAttribute(el, part)) {
        return false;
      }
    } else if (part.type === 'PseudoClassSelector' && part.name.toLowerCase() === 'root') {
      if (el.name !== 'svg') {
        return false;
      }
    }
  }
  return true;
}

function splitSelectorSegments(selector: Selector): SelectorSegment[] {
  const segments: SelectorSegment[] = [{ compound: [], combinatorToNext: null }];
  selector.children.forEach((child) => {
    if (child.type === 'Combinator') {
      const current = segments[segments.length - 1];
      if (current) {
        current.combinatorToNext = child.name;
      }
      segments.push({ compound: [], combinatorToNext: null });
    } else {
      segments[segments.length - 1]?.compound.push(child);
    }
  });
  return segments;
}

function previousTagSibling(el: Element): Element | null {
  let prev = el.prev;
  while (prev) {
    if (isTag(prev)) {
      return prev;
    }
    prev = prev.prev;
  }
  return null;
}

function matchesSegmentsAt(
  el: Element,
  segments: readonly SelectorSegment[],
  index: number,
): boolean {
  const seg = segments[index];
  if (!seg || !matchesCompound(el, seg.compound)) {
    return false;
  }
  if (index === 0) {
    return true;
  }
  const prevSeg = segments[index - 1];
  const combinator = prevSeg?.combinatorToNext ?? ' ';
  const parentEl = el.parent && isTag(el.parent) ? el.parent : null;

  if (combinator === '>') {
    return parentEl !== null && matchesSegmentsAt(parentEl, segments, index - 1);
  }
  if (combinator === '+') {
    const prev = previousTagSibling(el);
    return prev !== null && matchesSegmentsAt(prev, segments, index - 1);
  }
  if (combinator === '~') {
    let prev = previousTagSibling(el);
    while (prev) {
      if (matchesSegmentsAt(prev, segments, index - 1)) {
        return true;
      }
      prev = previousTagSibling(prev);
    }
    return false;
  }

  let ancestor = parentEl;
  while (ancestor) {
    if (matchesSegmentsAt(ancestor, segments, index - 1)) {
      return true;
    }
    ancestor = ancestor.parent && isTag(ancestor.parent) ? ancestor.parent : null;
  }
  return false;
}

export function collectStatePseudos(selector: Selector): Set<string> {
  const found = new Set<string>();
  cssTree.walk(selector, {
    visit: 'PseudoClassSelector',
    enter(node) {
      const lower = node.name.toLowerCase();
      if (STATE_PSEUDO_CLASSES.has(lower)) {
        found.add(lower);
      }
    },
  });
  return found;
}

export function matchesSelector(
  el: Element,
  selector: Selector,
  options?: MatchSelectorOptions,
): boolean {
  if (options?.rejectStatePseudos && collectStatePseudos(selector).size > 0) {
    return false;
  }
  const segments = splitSelectorSegments(selector);
  if (segments.length === 0) {
    return false;
  }
  return matchesSegmentsAt(el, segments, segments.length - 1);
}
