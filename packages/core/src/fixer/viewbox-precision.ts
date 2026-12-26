import { SVGPathData, type SVGCommand } from 'svg-pathdata';
import type { ParsedSvg } from '../parser.js';
import { countDecimalPlaces, GEOMETRIC_ATTRS, isValidViewBox } from '../rules/core/structure.js';
import { walkElements } from '../rules/helpers.js';
import { applyTextEdits, type TagSpan, type TextEdit, upsertAttrEdit } from './edits.js';

const NUMBER_TOKEN_RE = /[+-]?(?:\d+\.\d+|\.\d+|\d+)(?:[eE][+-]?\d+)?/g;
const NUMERIC_DIM_RE = /^\s*(\d+(?:\.\d+)?)(?:px)?\s*$/i;

function parsePositiveDimension(raw: string | undefined): number | null {
  if (!raw) {
    return null;
  }
  const match = NUMERIC_DIM_RE.exec(raw);
  if (!match?.[1]) {
    return null;
  }
  const num = Number(match[1]);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function roundNumber(value: number, decimals: number): number {
  const rounded = Number(value.toFixed(decimals));
  return Object.is(rounded, -0) ? 0 : rounded;
}

function roundCommandCoords(
  cmd: SVGCommand,
  decimals: number,
): { cmd: SVGCommand; dirty: boolean } {
  let dirty = false;
  const roundIfNeeded = (val: number): number => {
    if (countDecimalPlaces(val) <= decimals) {
      return val;
    }
    dirty = true;
    return roundNumber(val, decimals);
  };

  switch (cmd.type) {
    case SVGPathData.MOVE_TO:
    case SVGPathData.LINE_TO:
    case SVGPathData.SMOOTH_QUAD_TO:
      return {
        cmd: { ...cmd, x: roundIfNeeded(cmd.x), y: roundIfNeeded(cmd.y) },
        dirty,
      };
    case SVGPathData.HORIZ_LINE_TO:
      return { cmd: { ...cmd, x: roundIfNeeded(cmd.x) }, dirty };
    case SVGPathData.VERT_LINE_TO:
      return { cmd: { ...cmd, y: roundIfNeeded(cmd.y) }, dirty };
    case SVGPathData.QUAD_TO:
      return {
        cmd: {
          ...cmd,
          x1: roundIfNeeded(cmd.x1),
          y1: roundIfNeeded(cmd.y1),
          x: roundIfNeeded(cmd.x),
          y: roundIfNeeded(cmd.y),
        },
        dirty,
      };
    case SVGPathData.CURVE_TO:
      return {
        cmd: {
          ...cmd,
          x1: roundIfNeeded(cmd.x1),
          y1: roundIfNeeded(cmd.y1),
          x2: roundIfNeeded(cmd.x2),
          y2: roundIfNeeded(cmd.y2),
          x: roundIfNeeded(cmd.x),
          y: roundIfNeeded(cmd.y),
        },
        dirty,
      };
    case SVGPathData.SMOOTH_CURVE_TO:
      return {
        cmd: {
          ...cmd,
          x2: roundIfNeeded(cmd.x2),
          y2: roundIfNeeded(cmd.y2),
          x: roundIfNeeded(cmd.x),
          y: roundIfNeeded(cmd.y),
        },
        dirty,
      };
    case SVGPathData.ARC:
      return {
        cmd: {
          ...cmd,
          rX: roundIfNeeded(cmd.rX),
          rY: roundIfNeeded(cmd.rY),
          xRot: roundIfNeeded(cmd.xRot),
          x: roundIfNeeded(cmd.x),
          y: roundIfNeeded(cmd.y),
        },
        dirty,
      };
    default:
      return { cmd, dirty: false };
  }
}

export function fixRequireViewBox(
  parsed: ParsedSvg,
  tagSpans: ReadonlyMap<number, TagSpan>,
): string | null {
  const { root } = parsed;
  const currentViewBox = root.attribs['viewBox'];
  if (
    currentViewBox !== undefined &&
    currentViewBox.trim().length > 0 &&
    isValidViewBox(currentViewBox)
  ) {
    return null;
  }
  const width = parsePositiveDimension(root.attribs['width']);
  const height = parsePositiveDimension(root.attribs['height']);
  if (width === null || height === null || root.startIndex === null) {
    return null;
  }
  const span = tagSpans.get(root.startIndex);
  if (!span) {
    return null;
  }
  const edit = upsertAttrEdit(parsed.source, span, 'viewBox', `0 0 ${width} ${height}`);
  return applyTextEdits(parsed.source, [edit]);
}

export function fixCoordinatePrecision(
  parsed: ParsedSvg,
  tagSpans: ReadonlyMap<number, TagSpan>,
  decimals: number,
): string | null {
  const edits: TextEdit[] = [];

  walkElements(parsed.root, (el) => {
    if (el.startIndex === null) {
      return;
    }
    const span = tagSpans.get(el.startIndex);
    if (!span) {
      return;
    }

    for (const attr of span.attrs) {
      if (GEOMETRIC_ATTRS.has(attr.name)) {
        let changed = false;
        let tokenIndex = 0;
        const nextValue = attr.rawValue.replace(NUMBER_TOKEN_RE, (token) => {
          const currentIndex = tokenIndex;
          tokenIndex += 1;
          const num = Number(token);
          if (countDecimalPlaces(num) <= decimals) {
            return token;
          }
          const rounded = roundNumber(num, decimals);
          const isPositiveViewBoxDim =
            attr.name === 'viewBox' && (currentIndex === 2 || currentIndex === 3) && num > 0;
          const isPositiveSizeAttr =
            (attr.name === 'width' || attr.name === 'height') && currentIndex === 0 && num > 0;
          if ((isPositiveViewBoxDim || isPositiveSizeAttr) && rounded <= 0) {
            return token;
          }
          changed = true;
          return String(rounded);
        });
        if (changed && nextValue !== attr.rawValue) {
          edits.push({
            start: attr.valueStart,
            end: attr.valueEnd,
            replacement: nextValue,
          });
        }
      } else if (el.name === 'path' && attr.name === 'd' && attr.rawValue.trim().length > 0) {
        let commands: SVGCommand[];
        try {
          commands = SVGPathData.parse(attr.rawValue);
        } catch {
          continue;
        }
        let pathChanged = false;
        const roundedCommands = commands.map((cmd) => {
          const res = roundCommandCoords(cmd, decimals);
          if (res.dirty) {
            pathChanged = true;
          }
          return res.cmd;
        });
        if (!pathChanged) {
          continue;
        }
        const encoded = SVGPathData.encode(roundedCommands);
        if (encoded !== attr.rawValue) {
          edits.push({
            start: attr.valueStart,
            end: attr.valueEnd,
            replacement: encoded,
          });
        }
      }
    }
  });

  if (edits.length === 0) {
    return null;
  }
  return applyTextEdits(parsed.source, edits);
}
