import { animateSvg, fingerprintSvg } from '@judexlabs/miter-motion';
import {
  LUCIDE_ALIASES,
  LUCIDE_FINGERPRINTS,
  LUCIDE_ICONS,
  LUCIDE_META,
} from './generated/registry.js';
import type {
  AnimateLucideOptions,
  AnimateLucideResult,
  LucideIconEntry,
  LucideIconMeta,
} from './types.js';

export function resolveLucideCanonicalName(name: string): string | undefined {
  const normalized = name.trim().toLowerCase();
  if (normalized in LUCIDE_ICONS) {
    return normalized;
  }
  return LUCIDE_ALIASES[normalized];
}

export function getLucideIcon(name: string): LucideIconEntry | undefined {
  const canonical = resolveLucideCanonicalName(name);
  return canonical ? LUCIDE_ICONS[canonical] : undefined;
}

export function listLucideIcons(): readonly LucideIconMeta[] {
  return LUCIDE_META;
}

export function matchLucideFingerprint(svg: string): string | undefined {
  const hash = fingerprintSvg(svg);
  return LUCIDE_FINGERPRINTS[hash];
}

export function animateLucideSvg(
  svgOrName: string,
  options: AnimateLucideOptions = {},
): AnimateLucideResult | null {
  const trimmed = svgOrName.trim();
  if (!trimmed.startsWith('<')) {
    const entry = getLucideIcon(trimmed);
    if (!entry) {
      return null;
    }
    const result = entry.animate(options);
    return {
      ...result,
      match: 'curated',
      iconName: entry.name,
    };
  }

  const matchedName = matchLucideFingerprint(trimmed);
  if (matchedName) {
    const entry = LUCIDE_ICONS[matchedName];
    if (entry) {
      const result = animateSvg(trimmed, entry.recipe, options);
      return {
        ...result,
        match: 'curated',
        iconName: entry.name,
      };
    }
  }

  const fallback = options.fallbackPreset ?? 'pop';
  if (fallback === false) {
    return null;
  }

  const result = animateSvg(trimmed, fallback, options);
  return {
    ...result,
    match: 'fallback',
    iconName: null,
  };
}
