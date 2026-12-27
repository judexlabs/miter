import { type Element, isTag } from 'domhandler';
import { matchesPosixGlob } from './glob.js';
import type { ParsedSvg } from './parser.js';
import type { MiterConfig, MiterProfile, ProfileSource } from './types.js';

export interface ResolveProfileOptions {
  flagProfile?: MiterProfile;
  config?: MiterConfig;
}

export interface ResolvedProfile {
  profile: MiterProfile;
  source: ProfileSource;
}

const PRIMITIVE_TAGS = new Set([
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
]);

function isMiterProfile(value: string): value is MiterProfile {
  return (
    value === 'icon' || value === 'illustration' || value === 'diagram' || value === 'standalone'
  );
}

function normalizeMatchPath(filePath: string): string {
  return filePath.replaceAll('\\', '/').replace(/^\.\//, '');
}

function parseViewBoxMaxSide(viewBox: string | undefined): number | null {
  if (!viewBox) return null;
  const parts = viewBox
    .trim()
    .split(/[\s,]+/)
    .map((part) => Number(part));
  if (parts.length !== 4) return null;
  const width = parts[2];
  const height = parts[3];
  if (
    width === undefined ||
    height === undefined ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return null;
  }
  return Math.max(width, height);
}

function inspectDomSignals(root: Element): {
  hasDiagramTag: boolean;
  primitiveCount: number;
} {
  let hasDiagramTag = false;
  let primitiveCount = 0;

  const visit = (el: Element): void => {
    if (el.name === 'text' || el.name === 'marker') {
      hasDiagramTag = true;
    }
    if (PRIMITIVE_TAGS.has(el.name)) {
      primitiveCount += 1;
    }
    for (const child of el.children) {
      if (isTag(child)) {
        visit(child);
      }
    }
  };

  visit(root);
  return { hasDiagramTag, primitiveCount };
}

export function resolveProfile(
  parsed: ParsedSvg,
  options?: ResolveProfileOptions,
): ResolvedProfile {
  if (options?.flagProfile) {
    return { profile: options.flagProfile, source: 'flag' };
  }

  const attrRaw = parsed.root.attribs['data-miter-profile']?.trim();
  if (attrRaw && isMiterProfile(attrRaw)) {
    return { profile: attrRaw, source: 'attribute' };
  }

  if (options?.config) {
    const normalizedFile = normalizeMatchPath(parsed.file);
    for (const [glob, profile] of Object.entries(options.config.profiles)) {
      if (matchesPosixGlob(normalizedFile, normalizeMatchPath(glob))) {
        return { profile, source: 'config' };
      }
    }
  }

  const { hasDiagramTag, primitiveCount } = inspectDomSignals(parsed.root);
  if (hasDiagramTag) {
    return { profile: 'diagram', source: 'inferred' };
  }

  const maxSide = parseViewBoxMaxSide(parsed.root.attribs['viewBox']);
  if (maxSide !== null && maxSide <= 48 && primitiveCount <= 24) {
    return { profile: 'icon', source: 'inferred' };
  }

  return { profile: 'illustration', source: 'inferred' };
}
