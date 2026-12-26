import type { DiagnosticLocation } from '@judexlabs/miter-core/diagnostics';
import type { ParsedSvg } from '@judexlabs/miter-core/parser';
import type { MiterProfile } from '@judexlabs/miter-core/types';
import type { ProbeEdgeCrossing, ProbeElement, ProbeRawResult } from './probe-types.js';
import type { MountMode } from './types.js';

type SvgElement = ParsedSvg['root'];

export interface AnalyzedProbe {
  hasSvg: boolean;
  viewBox: ProbeRawResult['viewBox'];
  naturalSize: ProbeRawResult['naturalSize'];
  elements: ProbeElement[];
  edgeCrossings: ProbeEdgeCrossing[];
  defsIds: string[];
  resolvedFonts: string[];
}

function isElementNode(node: SvgElement['children'][number]): node is SvgElement {
  return node.type === 'tag' || node.type === 'style' || node.type === 'script';
}

function formatSelector(el: SvgElement): string {
  const id = el.attribs['id']?.trim();
  if (id) return `${el.name}#${id}`;
  const firstClass = el.attribs['class']?.trim().split(/\s+/)[0];
  if (firstClass) return `${el.name}.${firstClass}`;
  return el.name;
}

export function getMountMode(profile: MiterProfile): MountMode {
  return profile === 'standalone' ? 'standalone' : 'web';
}

export function isDescendantPath(
  ancestor: readonly number[],
  candidate: readonly number[],
): boolean {
  if (candidate.length <= ancestor.length) return false;
  for (let i = 0; i < ancestor.length; i += 1) {
    if (ancestor[i] !== candidate[i]) return false;
  }
  return true;
}

export function resolveLocationByPath(
  parsed: ParsedSvg,
  elementPath: readonly number[],
  fallbackSelector?: string,
): DiagnosticLocation {
  let current: SvgElement = parsed.root;
  for (const index of elementPath) {
    const childElements = current.children.filter(isElementNode);
    const next = childElements[index];
    if (!next) break;
    current = next;
  }
  const pos = parsed.indexToLineCol(current.startIndex ?? 0);
  return {
    line: pos.line,
    column: pos.column,
    selector: fallbackSelector ?? formatSelector(current),
  };
}

function attachTextHosts(raw: ProbeRawResult): ProbeElement[] {
  const canvasArea = raw.viewBox
    ? raw.viewBox.width * raw.viewBox.height
    : raw.naturalSize.width * raw.naturalSize.height;

  const hostCandidates = raw.elements.filter((el) => {
    if (!el.closedShape || el.ignored || el.isInvisible || el.isPatternFill) return false;
    if (el.role === 'bg' || el.role === 'decor' || el.role === 'backdrop') return false;
    const area = el.bbox.width * el.bbox.height;
    if (area <= 0) return false;
    if (canvasArea > 0 && area >= canvasArea * 0.85) return false;
    return true;
  });

  return raw.elements.map((el) => {
    if (!el.isText || !el.hasTextContent) return el;
    const tb = el.bbox;
    const cx = tb.x + tb.width * 0.5;
    const cy = tb.y + tb.height * 0.5;
    let best: ProbeElement | undefined;
    let bestArea = Number.POSITIVE_INFINITY;

    for (const candidate of hostCandidates) {
      if (candidate.order === el.order) continue;
      const sb = candidate.bbox;
      if (cx >= sb.x && cx <= sb.x + sb.width && cy >= sb.y && cy <= sb.y + sb.height) {
        const area = sb.width * sb.height;
        if (area < bestArea) {
          bestArea = area;
          best = candidate;
        }
      }
    }

    if (!best) return el;
    const sb = best.bbox;
    return {
      ...el,
      parentBox: sb,
      padding: {
        left: tb.x - sb.x,
        right: sb.x + sb.width - (tb.x + tb.width),
        top: tb.y - sb.y,
        bottom: sb.y + sb.height - (tb.y + tb.height),
      },
    };
  });
}

function findEdgeCrossings(
  raw: ProbeRawResult,
  elements: readonly ProbeElement[],
): ProbeEdgeCrossing[] {
  const backdrops = elements.filter((el) => el.isOpaqueBackdrop);
  const textNodes = elements.filter(
    (el) =>
      el.isText && el.hasTextContent && !el.ignored && el.role !== 'bg' && el.role !== 'decor',
  );

  const crossings: ProbeEdgeCrossing[] = [];
  for (const edge of raw.edges) {
    for (const textNode of textNodes) {
      if (
        isDescendantPath(edge.path, textNode.path) ||
        isDescendantPath(textNode.path, edge.path)
      ) {
        continue;
      }
      const tb = textNode.bbox;
      let uncoveredHit: { x: number; y: number } | undefined;

      for (const pt of edge.points) {
        if (pt.x > tb.x && pt.x < tb.x + tb.width && pt.y > tb.y && pt.y < tb.y + tb.height) {
          const covered = backdrops.some(
            (bd) =>
              bd.order > edge.order &&
              bd.order < textNode.order &&
              pt.x >= bd.bbox.x &&
              pt.x <= bd.bbox.x + bd.bbox.width &&
              pt.y >= bd.bbox.y &&
              pt.y <= bd.bbox.y + bd.bbox.height,
          );
          if (!covered) {
            uncoveredHit = pt;
            break;
          }
        }
      }

      if (uncoveredHit) {
        crossings.push({
          edgePath: edge.path,
          edgeSelector: edge.selector,
          textPath: textNode.path,
          textSelector: textNode.selector,
          edgeBbox: edge.bbox,
          textBbox: tb,
          hitPoint: uncoveredHit,
        });
      }
    }
  }
  return crossings;
}

export function analyzeProbe(raw: ProbeRawResult): AnalyzedProbe {
  const elements = attachTextHosts(raw);
  const edgeCrossings = findEdgeCrossings(raw, elements);
  return {
    hasSvg: raw.hasSvg,
    viewBox: raw.viewBox,
    naturalSize: raw.naturalSize,
    elements,
    edgeCrossings,
    defsIds: raw.defsIds,
    resolvedFonts: raw.resolvedFonts,
  };
}
