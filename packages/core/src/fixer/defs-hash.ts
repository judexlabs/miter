import * as cssTree from '../css-tree.js';
import type { CssNode } from 'css-tree';
import type { Element } from 'domhandler';
import type { ParsedStyleBlock, ParsedSvg } from '../parser.js';
import { isGenericExporterId } from '../rules/core/defs.js';
import { walkElements } from '../rules/helpers.js';
import { applyTextEdits, type TagSpan, type TextEdit } from './edits.js';

const PREFIXED_ID_RE = /^m-[0-9a-f]{6}-/;
const URL_FRAG_REPLACE_RE = /(url\(\s*['"]?#)([^'"\s)]+)(['"]?\s*\))/gi;
const HREF_FRAG_RE = /^(\s*#)([^\s]+)(\s*)$/;

const PROTECTED_ATTRS = new Set([
  'id',
  'data-part',
  'data-layer',
  'data-motion',
  'data-miter-role',
  'data-miter-scope',
  'data-miter-profile',
  'data-miter-ignore',
]);

function allocateUniqueId(base: string, usedIds: Set<string>): string {
  if (!usedIds.has(base)) {
    usedIds.add(base);
    return base;
  }
  let suffix = 2;
  while (usedIds.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  const unique = `${base}-${suffix}`;
  usedIds.add(unique);
  return unique;
}

function replaceUrlRefs(raw: string, renameMap: ReadonlyMap<string, string>): string {
  return raw.replace(URL_FRAG_REPLACE_RE, (full, prefix: string, id: string, suffix: string) => {
    const mapped = renameMap.get(id);
    return mapped ? `${prefix}${mapped}${suffix}` : full;
  });
}

function cssRangeToSource(
  styleBlock: ParsedStyleBlock,
  startOffset: number,
  endOffset: number,
): { start: number; end: number } | null {
  if (endOffset <= startOffset) {
    return null;
  }
  const start = styleBlock.cssOffsetToSourceIndex(startOffset);
  const lastCharSrc = styleBlock.cssOffsetToSourceIndex(endOffset - 1);
  if (lastCharSrc - start !== endOffset - startOffset - 1) {
    return null;
  }
  return { start, end: lastCharSrc + 1 };
}

function collectStyleEdits(
  styleBlock: ParsedStyleBlock,
  renameMap: ReadonlyMap<string, string>,
): TextEdit[] {
  if (!styleBlock.ast) {
    return [];
  }
  const edits: TextEdit[] = [];

  cssTree.walk(styleBlock.ast, {
    enter(node: CssNode) {
      if (node.type === 'Url' && node.loc) {
        const startOffset = node.loc.start.offset;
        const endOffset = node.loc.end.offset;
        const rawSlice = styleBlock.cssText.slice(startOffset, endOffset);
        const replaced = replaceUrlRefs(rawSlice, renameMap);
        if (replaced !== rawSlice) {
          const range = cssRangeToSource(styleBlock, startOffset, endOffset);
          if (range) {
            edits.push({ start: range.start, end: range.end, replacement: replaced });
          }
        }
      } else if (node.type === 'IdSelector' && node.loc) {
        const mapped = renameMap.get(node.name);
        if (mapped) {
          const range = cssRangeToSource(styleBlock, node.loc.start.offset, node.loc.end.offset);
          if (range) {
            edits.push({ start: range.start, end: range.end, replacement: `#${mapped}` });
          }
        }
      } else if (node.type === 'Declaration' && node.value.type === 'Raw' && node.value.loc) {
        const startOffset = node.value.loc.start.offset;
        const endOffset = node.value.loc.end.offset;
        const rawSlice = styleBlock.cssText.slice(startOffset, endOffset);
        const replaced = replaceUrlRefs(rawSlice, renameMap);
        if (replaced !== rawSlice) {
          const range = cssRangeToSource(styleBlock, startOffset, endOffset);
          if (range) {
            edits.push({ start: range.start, end: range.end, replacement: replaced });
          }
        }
      }
    },
  });

  return edits;
}

export function fixDefsIdCollision(
  parsed: ParsedSvg,
  tagSpans: ReadonlyMap<number, TagSpan>,
  hash6: string,
): string | null {
  const occurrences = new Map<string, Element[]>();
  const usedIds = new Set<string>();

  walkElements(parsed.root, (el) => {
    const id = el.attribs['id']?.trim();
    if (!id) {
      return;
    }
    usedIds.add(id);
    const list = occurrences.get(id);
    if (list) {
      list.push(el);
    } else {
      occurrences.set(id, [el]);
    }
  });

  const renameMap = new Map<string, string>();
  const perElementRename = new Map<Element, string>();

  for (const [id, elements] of occurrences) {
    if (PREFIXED_ID_RE.test(id)) {
      continue;
    }
    const isDuplicate = elements.length > 1;
    const isGeneric = isGenericExporterId(id);
    if (!isDuplicate && !isGeneric) {
      continue;
    }

    const firstEl = elements[0];
    if (firstEl) {
      const nextPrimary = allocateUniqueId(`m-${hash6}-${id}`, usedIds);
      renameMap.set(id, nextPrimary);
      perElementRename.set(firstEl, nextPrimary);
    }

    for (let i = 1; i < elements.length; i += 1) {
      const dupEl = elements[i];
      if (!dupEl) {
        continue;
      }
      const nextDup = allocateUniqueId(`m-${hash6}-${id}`, usedIds);
      perElementRename.set(dupEl, nextDup);
    }
  }

  if (perElementRename.size === 0) {
    return null;
  }

  const edits: TextEdit[] = [];

  walkElements(parsed.root, (el) => {
    if (el.startIndex === null) {
      return;
    }
    const span = tagSpans.get(el.startIndex);
    if (!span) {
      return;
    }

    const nextId = perElementRename.get(el);
    if (nextId) {
      const idAttr = span.attrs.find((attr) => attr.name === 'id');
      if (idAttr) {
        edits.push({ start: idAttr.valueStart, end: idAttr.valueEnd, replacement: nextId });
      }
    }

    for (const attr of span.attrs) {
      if (PROTECTED_ATTRS.has(attr.name)) {
        continue;
      }
      if (attr.name === 'href' || attr.name === 'xlink:href') {
        const match = HREF_FRAG_RE.exec(attr.rawValue);
        if (match?.[2]) {
          const mapped = renameMap.get(match[2]);
          if (mapped) {
            edits.push({
              start: attr.valueStart,
              end: attr.valueEnd,
              replacement: `${match[1] ?? '#'}${mapped}${match[3] ?? ''}`,
            });
          }
        }
        continue;
      }

      const replaced = replaceUrlRefs(attr.rawValue, renameMap);
      if (replaced !== attr.rawValue) {
        edits.push({
          start: attr.valueStart,
          end: attr.valueEnd,
          replacement: replaced,
        });
      }
    }
  });

  for (const styleBlock of parsed.styles) {
    edits.push(...collectStyleEdits(styleBlock, renameMap));
  }

  if (edits.length === 0) {
    return null;
  }
  return applyTextEdits(parsed.source, edits);
}
