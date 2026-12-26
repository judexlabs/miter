import { describe, expect, it } from 'vite-plus/test';
import { parseSvg } from './parser.js';
import { resolveProfile } from './profile.js';

describe('resolveProfile', () => {
  it('enforces precedence: flag > data-miter-profile > miter.json > inferred', () => {
    const svg = '<svg data-miter-profile="icon" viewBox="0 0 100 100"><text>A</text></svg>';
    const parsed = parseSvg(svg, 'diagrams/a.svg');
    if (!parsed.ok) throw new Error('expected ok');
    const config = { profiles: { 'diagrams/**/*.svg': 'diagram' as const }, rules: {}, ignore: [] };

    expect(resolveProfile(parsed, { flagProfile: 'standalone', config })).toEqual({
      profile: 'standalone',
      source: 'flag',
    });
    expect(resolveProfile(parsed, { config })).toEqual({
      profile: 'icon',
      source: 'attribute',
    });

    const noAttr = parseSvg(
      '<svg viewBox="0 0 100 100"><rect width="10" height="10"/></svg>',
      'diagrams/a.svg',
    );
    if (!noAttr.ok) throw new Error('expected ok');
    expect(resolveProfile(noAttr, { config })).toEqual({
      profile: 'diagram',
      source: 'config',
    });

    const inferredIcon = parseSvg('<svg viewBox="0 0 24 24"><path d="M0 0h24"/></svg>', 'x.svg');
    if (!inferredIcon.ok) throw new Error('expected ok');
    expect(resolveProfile(inferredIcon)).toEqual({
      profile: 'icon',
      source: 'inferred',
    });
  });

  it('infers diagram when <text> or <marker> is present, and illustration otherwise above 48px or 24 primitives', () => {
    const withMarker = parseSvg(
      '<svg viewBox="0 0 24 24"><defs><marker id="arrow"/></defs></svg>',
      'm.svg',
    );
    if (!withMarker.ok) throw new Error('expected ok');
    expect(resolveProfile(withMarker)).toEqual({ profile: 'diagram', source: 'inferred' });

    const largeIllustration = parseSvg(
      '<svg viewBox="0 0 120 120"><rect width="100" height="100"/></svg>',
      'hero.svg',
    );
    if (!largeIllustration.ok) throw new Error('expected ok');
    expect(resolveProfile(largeIllustration)).toEqual({
      profile: 'illustration',
      source: 'inferred',
    });

    const densePrimitives = Array.from({ length: 25 }, () => '<circle cx="1" cy="1" r="1"/>').join(
      '',
    );
    const denseSvg = parseSvg(`<svg viewBox="0 0 24 24">${densePrimitives}</svg>`, 'dense.svg');
    if (!denseSvg.ok) throw new Error('expected ok');
    expect(resolveProfile(denseSvg)).toEqual({ profile: 'illustration', source: 'inferred' });
  });

  it('uses the first matching glob entry in miter.json profiles', () => {
    const svg = parseSvg(
      '<svg viewBox="0 0 24 24"><path d="M0 0h10"/></svg>',
      'assets/icons/a.svg',
    );
    if (!svg.ok) throw new Error('expected ok');
    const config = {
      profiles: {
        'assets/icons/**/*.svg': 'icon' as const,
        'assets/**/*.svg': 'illustration' as const,
      },
      rules: {},
      ignore: [],
    };
    expect(resolveProfile(svg, { config })).toEqual({ profile: 'icon', source: 'config' });
  });
});
