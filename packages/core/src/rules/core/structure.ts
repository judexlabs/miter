import { SVGPathData, type SVGCommand } from 'svg-pathdata';
import type { Diagnostic } from '../../diagnostics.js';
import { createDiagnostic, getElementLocation, getRuleOverride, walkElements } from '../helpers.js';
import type { StaticRule, StaticRuleContext } from '../types.js';

const REQUIRE_VIEWBOX_ID = 'miter/core/require-viewbox';
const COORDINATE_PRECISION_ID = 'miter/core/coordinate-precision';

const NUMBER_TOKEN_RE = /[+-]?(?:\d+\.\d+|\.\d+|\d+)(?:[eE][+-]?\d+)?/g;

export const GEOMETRIC_ATTRS = new Set([
  'viewBox',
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
]);

export function isValidViewBox(value: string): boolean {
  const parts = value.trim().split(/[\s,]+/);
  if (parts.length !== 4) {
    return false;
  }
  const nums = parts.map((part) => Number(part));
  if (nums.some((num) => !Number.isFinite(num))) {
    return false;
  }
  const width = nums[2];
  const height = nums[3];
  return width !== undefined && height !== undefined && width > 0 && height > 0;
}

export function countDecimalPlaces(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const normalized = String(value);
  const expMatch = /^(-?\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/.exec(normalized);
  if (expMatch) {
    const fracLen = expMatch[2]?.length ?? 0;
    const exp = Number(expMatch[3]);
    return Math.max(0, fracLen - exp);
  }
  const dotIdx = normalized.indexOf('.');
  return dotIdx === -1 ? 0 : normalized.length - dotIdx - 1;
}

function collectCommandCoords(cmd: SVGCommand): number[] {
  switch (cmd.type) {
    case SVGPathData.MOVE_TO:
    case SVGPathData.LINE_TO:
    case SVGPathData.SMOOTH_QUAD_TO:
      return [cmd.x, cmd.y];
    case SVGPathData.HORIZ_LINE_TO:
      return [cmd.x];
    case SVGPathData.VERT_LINE_TO:
      return [cmd.y];
    case SVGPathData.QUAD_TO:
      return [cmd.x1, cmd.y1, cmd.x, cmd.y];
    case SVGPathData.CURVE_TO:
      return [cmd.x1, cmd.y1, cmd.x2, cmd.y2, cmd.x, cmd.y];
    case SVGPathData.SMOOTH_CURVE_TO:
      return [cmd.x2, cmd.y2, cmd.x, cmd.y];
    case SVGPathData.ARC:
      return [cmd.rX, cmd.rY, cmd.xRot, cmd.x, cmd.y];
    default:
      return [];
  }
}

interface PrecisionOverflow {
  count: number;
  maxDecimals: number;
  sample: number;
}

function inspectNumbers(values: readonly number[], limit: number): PrecisionOverflow | null {
  let count = 0;
  let maxDecimals = 0;
  let sample = 0;

  for (const num of values) {
    const decimals = countDecimalPlaces(num);
    if (decimals > limit) {
      if (count === 0) {
        sample = num;
      }
      count += 1;
      if (decimals > maxDecimals) {
        maxDecimals = decimals;
      }
    }
  }

  return count > 0 ? { count, maxDecimals, sample } : null;
}

function checkRequireViewBox(ctx: StaticRuleContext): Diagnostic[] {
  const { root } = ctx.parsed;
  const viewBox = root.attribs['viewBox'];
  const location = getElementLocation(ctx.parsed, root);

  if (viewBox === undefined || viewBox.trim().length === 0) {
    return [
      createDiagnostic({
        ruleId: REQUIRE_VIEWBOX_ID,
        ctx,
        location,
        summary: 'Root <svg> is missing a viewBox attribute.',
        evidence: { viewBox: null },
      }),
    ];
  }

  if (!isValidViewBox(viewBox)) {
    return [
      createDiagnostic({
        ruleId: REQUIRE_VIEWBOX_ID,
        ctx,
        location,
        summary: `Root <svg> has invalid viewBox "${viewBox}".`,
        evidence: { viewBox },
      }),
    ];
  }

  return [];
}

function checkCoordinatePrecision(ctx: StaticRuleContext): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const limit = getRuleOverride(ctx.config, COORDINATE_PRECISION_ID).decimals ?? 2;

  walkElements(ctx.parsed.root, (el) => {
    const location = getElementLocation(ctx.parsed, el);

    for (const [attr, rawValue] of Object.entries(el.attribs)) {
      if (!GEOMETRIC_ATTRS.has(attr)) {
        continue;
      }
      const matches = rawValue.match(NUMBER_TOKEN_RE);
      if (!matches) {
        continue;
      }
      const numbers = matches.map((token) => Number(token));
      const overflow = inspectNumbers(numbers, limit);
      if (overflow) {
        diagnostics.push(
          createDiagnostic({
            ruleId: COORDINATE_PRECISION_ID,
            ctx,
            location,
            summary: `Attribute "${attr}" exceeds ${limit} decimal places (max ${overflow.maxDecimals}, e.g. ${overflow.sample}).`,
            evidence: {
              attribute: attr,
              count: overflow.count,
              maxDecimals: overflow.maxDecimals,
              limit,
              sample: overflow.sample,
            },
          }),
        );
      }
    }

    if (el.name === 'path') {
      const pathData = el.attribs['d'];
      if (pathData && pathData.trim().length > 0) {
        let commands: SVGCommand[];
        try {
          commands = SVGPathData.parse(pathData);
        } catch {
          return;
        }
        const coords: number[] = [];
        for (const cmd of commands) {
          coords.push(...collectCommandCoords(cmd));
        }
        const overflow = inspectNumbers(coords, limit);
        if (overflow) {
          diagnostics.push(
            createDiagnostic({
              ruleId: COORDINATE_PRECISION_ID,
              ctx,
              location,
              summary: `Path "d" contains ${overflow.count} coordinate(s) exceeding ${limit} decimal places (max ${overflow.maxDecimals}, e.g. ${overflow.sample}).`,
              evidence: {
                attribute: 'd',
                count: overflow.count,
                maxDecimals: overflow.maxDecimals,
                limit,
                sample: overflow.sample,
              },
            }),
          );
        }
      }
    }
  });

  return diagnostics;
}

export const STRUCTURE_RULES: readonly StaticRule[] = [
  { id: REQUIRE_VIEWBOX_ID, checkFile: checkRequireViewBox },
  { id: COORDINATE_PRECISION_ID, checkFile: checkCoordinatePrecision },
];
