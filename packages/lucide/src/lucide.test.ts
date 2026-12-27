import { describe, expect, it } from 'vite-plus/test';
import {
  animateLucideSvg,
  getIcon,
  getLucideIcon,
  listLucideIcons,
  matchLucideFingerprint,
} from './index.js';

const BELL_RAW_3DEC = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/></svg>`;

const UNKNOWN_CUSTOM_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"><polygon points="12 2 22 22 2 22"/></svg>`;

describe('@judexlabs/miter-lucide', () => {
  it('ships all 32 curated Lucide icons across all 7 archetypes', () => {
    const list = listLucideIcons();
    expect(list).toHaveLength(32);

    const archetypes = new Set(list.map((entry) => entry.archetype));
    expect(archetypes).toEqual(
      new Set(['swing', 'draw', 'nudge', 'rotate', 'pop', 'semantic', 'ambient']),
    );
  });

  it('resolves canonical names and aliases such as trash-2 -> trash', () => {
    const byCanonical = getLucideIcon('trash');
    const byAlias = getLucideIcon('trash-2');
    const byGeneric = getIcon('trash-2');
    expect(byCanonical).toBeDefined();
    expect(byAlias).toBe(byCanonical);
    expect(byGeneric).toBe(byCanonical);

    const animByName = animateLucideSvg('trash-2');
    expect(animByName?.match).toBe('curated');
    expect(animByName?.iconName).toBe('trash');
    expect(animByName?.svg).toContain('data-miter-part="lid"');
  });

  it('auto-matches raw 3-decimal Lucide SVGs by normalized geometry fingerprint', () => {
    expect(matchLucideFingerprint(BELL_RAW_3DEC)).toBe('bell');
    const matched = animateLucideSvg(BELL_RAW_3DEC);
    expect(matched?.match).toBe('curated');
    expect(matched?.iconName).toBe('bell');
    expect(matched?.svg).toContain('data-miter-part="dome"');
    expect(matched?.svg).toContain('data-miter-part="clapper"');
    expect(matched?.svg).toContain('prefers-reduced-motion');
  });

  it('falls back cleanly to preset on unknown SVGs or returns null when fallbackPreset is false', () => {
    const fallbackDefault = animateLucideSvg(UNKNOWN_CUSTOM_SVG);
    expect(fallbackDefault?.match).toBe('fallback');
    expect(fallbackDefault?.iconName).toBeNull();
    expect(fallbackDefault?.recipe.id).toBe('preset/pop');

    const fallbackDraw = animateLucideSvg(UNKNOWN_CUSTOM_SVG, { fallbackPreset: 'draw' });
    expect(fallbackDraw?.match).toBe('fallback');
    expect(fallbackDraw?.recipe.id).toBe('preset/draw');

    const disabled = animateLucideSvg(UNKNOWN_CUSTOM_SVG, { fallbackPreset: false });
    expect(disabled).toBeNull();

    expect(animateLucideSvg('nonexistent-icon')).toBeNull();
  });
});
