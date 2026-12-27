import type {
  IconPrimitiveInfo,
  ParsedAttr,
  ScannedStyleBlock,
  ScannedSvg,
  ScannedTag,
  StringEdit,
} from './svg-types.js';
import type { PrimitiveTag } from './types.js';

export const PRIMITIVE_TAGS: ReadonlySet<string> = new Set<PrimitiveTag>([
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
]);

export const GEOMETRIC_ATTRS: ReadonlySet<string> = new Set([
  'd',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'width',
  'height',
  'points',
  'viewBox',
]);

const METADATA_TAGS = new Set(['style', 'title', 'desc', 'defs', 'metadata']);
const NUMBER_TOKEN_RE = /[+-]?(?:\d+\.\d+|\.\d+|\d+)(?:[eE][+-]?\d+)?/g;
const EVENT_HANDLER_ATTR_RE = /^on[a-z]/i;
const JAVASCRIPT_URI_RE = /^\s*javascript\s*:/i;

function round2(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function normalizeGeometricValue(value: string): string {
  let out = '';
  let lastIndex = 0;
  let prevEnd = -1;
  for (const match of value.matchAll(NUMBER_TOKEN_RE)) {
    const idx = match.index;
    const token = match[0];
    out += value.slice(lastIndex, idx);
    const num = Number(token);
    const formatted = Number.isFinite(num) ? String(round2(num)) : token;
    if (prevEnd === idx && !formatted.startsWith('-') && !formatted.startsWith('+')) {
      out += ' ';
    }
    out += formatted;
    lastIndex = idx + token.length;
    prevEnd = lastIndex;
  }
  out += value.slice(lastIndex);
  return out;
}

function decodeBasicEntities(value: string): string {
  return value
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

function parseAttributes(
  source: string,
  start: number,
  end: number,
): { attrs: ParsedAttr[]; attrMap: Record<string, string>; selfClosing: boolean } {
  const attrs: ParsedAttr[] = [];
  const attrMap: Record<string, string> = {};
  let pos = start;
  let selfClosing = false;

  while (pos < end) {
    while (pos < end && /\s/.test(source[pos] ?? '')) {
      pos += 1;
    }
    if (pos >= end) break;
    if (source[pos] === '/') {
      selfClosing = true;
      pos += 1;
      continue;
    }

    const nameStart = pos;
    while (pos < end && !/[\s=/>]/.test(source[pos] ?? '')) {
      pos += 1;
    }
    const name = source.slice(nameStart, pos);
    if (!name) {
      throw new Error(`Malformed attribute syntax near offset ${pos}.`);
    }

    while (pos < end && /\s/.test(source[pos] ?? '')) {
      pos += 1;
    }
    if (source[pos] !== '=') {
      throw new Error(`Attribute "${name}" is missing a value.`);
    }
    pos += 1;
    while (pos < end && /\s/.test(source[pos] ?? '')) {
      pos += 1;
    }

    const quote = source[pos];
    if (quote !== '"' && quote !== "'") {
      throw new Error(`Attribute "${name}" must use quoted string value.`);
    }
    pos += 1;
    const valueStart = pos;
    const valueEnd = source.indexOf(quote, valueStart);
    if (valueEnd === -1 || valueEnd > end) {
      throw new Error(`Unclosed quote for attribute "${name}".`);
    }
    const rawValue = source.slice(valueStart, valueEnd);
    const decoded = decodeBasicEntities(rawValue);
    pos = valueEnd + 1;

    if (EVENT_HANDLER_ATTR_RE.test(name)) {
      throw new Error(`Unsafe inline event handler attribute "${name}" is forbidden.`);
    }
    if (
      (name === 'href' || name === 'xlink:href' || name === 'src') &&
      JAVASCRIPT_URI_RE.test(decoded)
    ) {
      throw new Error(`Unsafe javascript: URI in attribute "${name}" is forbidden.`);
    }

    attrs.push({
      name,
      value: decoded,
      start: nameStart,
      end: pos,
      valueStart,
      valueEnd,
    });
    attrMap[name] = decoded;
  }

  return { attrs, attrMap, selfClosing };
}

function findTagEnd(source: string, start: number): number {
  let quote: string | null = null;
  for (let i = start; i < source.length; i += 1) {
    const ch = source[i];
    if (quote !== null) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '>') {
      return i;
    }
  }
  return -1;
}

export function scanSvg(source: string): ScannedSvg {
  if (typeof source !== 'string' || source.trim().length === 0) {
    throw new Error('SVG input is empty.');
  }

  const stack: Array<{
    tag: string;
    attrs: ParsedAttr[];
    attrMap: Record<string, string>;
    openStart: number;
    openEnd: number;
    depth: number;
  }> = [];

  let root: ScannedTag | null = null;
  let sawRoot = false;
  const primitives: ScannedTag[] = [];
  const directChildren: ScannedTag[] = [];
  const miterStyleBlocks: ScannedStyleBlock[] = [];
  let hasTitleElement = false;

  let pos = 0;
  while (pos < source.length) {
    const lt = source.indexOf('<', pos);
    if (lt === -1) break;

    if (source.startsWith('<!--', lt)) {
      const end = source.indexOf('-->', lt + 4);
      if (end === -1) throw new Error('Unclosed XML comment.');
      pos = end + 3;
      continue;
    }
    if (source.startsWith('<![CDATA[', lt)) {
      const end = source.indexOf(']]>', lt + 9);
      if (end === -1) throw new Error('Unclosed CDATA section.');
      pos = end + 3;
      continue;
    }
    if (source.startsWith('<?', lt)) {
      const end = source.indexOf('?>', lt + 2);
      if (end === -1) throw new Error('Unclosed XML processing instruction.');
      pos = end + 2;
      continue;
    }
    if (source.startsWith('<!', lt)) {
      const end = source.indexOf('>', lt + 2);
      if (end === -1) throw new Error('Unclosed XML declaration.');
      const decl = source.slice(lt + 2, end).trim();
      if (/^doctype\s+html\b/i.test(decl)) {
        throw new Error('HTML document is not a valid SVG.');
      }
      pos = end + 1;
      continue;
    }

    if (source[lt + 1] === '/') {
      const gt = source.indexOf('>', lt + 2);
      if (gt === -1) throw new Error('Unclosed closing tag.');
      const closeName = source.slice(lt + 2, gt).trim();
      const top = stack.pop();
      if (!top || top.tag !== closeName) {
        throw new Error(`Mismatched closing tag </${closeName}>.`);
      }
      const scanned: ScannedTag = {
        tag: top.tag,
        attrs: top.attrs,
        attrMap: top.attrMap,
        openStart: top.openStart,
        openEnd: top.openEnd,
        closeStart: lt,
        closeEnd: gt + 1,
        selfClosing: false,
        depth: top.depth,
      };
      if (top.depth === 0) {
        root = scanned;
      } else if (top.depth === 1) {
        directChildren.push(scanned);
        if (scanned.tag === 'style' && 'data-miter-motion' in scanned.attrMap) {
          miterStyleBlocks.push({
            start: scanned.openStart,
            end: scanned.closeEnd,
            isMiterMotion: true,
          });
        }
        if (scanned.tag === 'title') {
          const inner = source.slice(scanned.openEnd, scanned.closeStart).trim();
          if (inner.length > 0) hasTitleElement = true;
        }
      }
      if (PRIMITIVE_TAGS.has(scanned.tag)) {
        primitives.push(scanned);
      }
      pos = gt + 1;
      continue;
    }

    const gt = findTagEnd(source, lt + 1);
    if (gt === -1) throw new Error('Unclosed opening tag.');

    let nameEnd = lt + 1;
    while (nameEnd < gt && !/[\s/>]/.test(source[nameEnd] ?? '')) {
      nameEnd += 1;
    }
    const tag = source.slice(lt + 1, nameEnd);
    if (!tag) throw new Error(`Malformed tag near offset ${lt}.`);
    if (tag.toLowerCase() === 'script') {
      throw new Error('Unsafe <script> element is forbidden in SVG input.');
    }

    const { attrs, attrMap, selfClosing } = parseAttributes(source, nameEnd, gt);
    const depth = stack.length;

    if (depth === 0) {
      if (sawRoot) {
        throw new Error('Multiple root elements found in SVG input.');
      }
      if (tag !== 'svg') {
        throw new Error(`Expected root <svg> element, found <${tag}>.`);
      }
      sawRoot = true;
    }

    if (selfClosing) {
      const scanned: ScannedTag = {
        tag,
        attrs,
        attrMap,
        openStart: lt,
        openEnd: gt + 1,
        closeStart: lt,
        closeEnd: gt + 1,
        selfClosing: true,
        depth,
      };
      if (depth === 0) {
        root = scanned;
      } else if (depth === 1) {
        directChildren.push(scanned);
        if (tag === 'style' && 'data-miter-motion' in attrMap) {
          miterStyleBlocks.push({
            start: scanned.openStart,
            end: scanned.closeEnd,
            isMiterMotion: true,
          });
        }
      }
      if (PRIMITIVE_TAGS.has(tag)) {
        primitives.push(scanned);
      }
    } else {
      stack.push({ tag, attrs, attrMap, openStart: lt, openEnd: gt + 1, depth });
    }

    pos = gt + 1;
  }

  if (stack.length > 0) {
    throw new Error(`Unclosed tag <${stack[stack.length - 1]?.tag ?? 'unknown'}>.`);
  }
  if (!root) {
    throw new Error('Missing root <svg> element.');
  }

  primitives.sort((a, b) => a.openStart - b.openStart);
  directChildren.sort((a, b) => a.openStart - b.openStart);

  const visualChildren = directChildren.filter((child) => !METADATA_TAGS.has(child.tag));
  const onlyVisual = visualChildren.length === 1 ? visualChildren[0] : undefined;
  const existingRootGroup =
    onlyVisual && onlyVisual.tag === 'g' && onlyVisual.attrMap['data-miter-part'] === 'root'
      ? onlyVisual
      : null;

  return {
    source,
    root,
    primitives,
    directChildren,
    miterStyleBlocks,
    existingRootGroup,
    hasTitleElement,
  };
}

export function parseIconPrimitives(svg: string): IconPrimitiveInfo[] {
  const scanned = scanSvg(svg);
  return scanned.primitives.map((el, index) => ({
    index,
    tag: el.tag as PrimitiveTag,
    attrs: el.attrMap,
  }));
}

export function applyStringEdits(source: string, edits: readonly StringEdit[]): string {
  if (edits.length === 0) return source;
  const sorted = [...edits].sort((a, b) => b.start - a.start || b.end - a.end);
  let output = source;
  let lastStart = source.length + 1;
  for (const edit of sorted) {
    if (edit.end > lastStart) {
      throw new Error(`Overlapping string edits at [${edit.start}, ${edit.end}].`);
    }
    output = output.slice(0, edit.start) + edit.replacement + output.slice(edit.end);
    lastStart = edit.start;
  }
  return output;
}
