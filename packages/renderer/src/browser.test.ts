import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSvg } from '@judexlabs/miter-core/parser';
import { describe, expect, it } from 'vite-plus/test';
import { evaluateRenderedProbe, type ProbeElement, type ProbeRawResult } from './browser.js';

const DIST_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const RELATIVE_IMPORT_RE = /(?:from|import)\s*['"](\.[^'"]+)['"]/g;
const NODE_IMPORT_RE = /\bfrom\s*['"]node:/;

function makeEl(overrides: Partial<ProbeElement>): ProbeElement {
  const bbox = overrides.bbox ?? { x: 10, y: 10, width: 80, height: 40 };
  return {
    path: [0],
    order: 0,
    tag: 'rect',
    selector: 'rect',
    ignored: false,
    clipped: false,
    closedShape: true,
    isText: false,
    hasTextContent: false,
    isPatternFill: false,
    isInvisible: false,
    isOpaqueBackdrop: false,
    bbox,
    viewBoxCheckBox: overrides.viewBoxCheckBox ?? bbox,
    ...overrides,
  };
}

describe('miter-renderer browser subpath', () => {
  it('fires all 4 rendered rules from synthetic ProbeRawResult fixtures', () => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><rect x="10" y="10" width="80" height="40"/><rect x="60" y="20" width="80" height="40"/><text x="50" y="34">Long label</text><line x1="0" y1="30" x2="200" y2="30"/></svg>';
    const parsed = parseSvg(svg, 'diagram.svg');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) throw new Error('Expected SVG to parse');

    const rawProbe: ProbeRawResult = {
      hasSvg: true,
      viewBox: { x: 0, y: 0, width: 200, height: 100 },
      naturalSize: { width: 200, height: 100 },
      defsIds: [],
      resolvedFonts: ['Inter'],
      elements: [
        makeEl({
          path: [0],
          order: 0,
          selector: 'rect#a',
          bbox: { x: -10, y: 10, width: 90, height: 40 },
          viewBoxCheckBox: { x: -10, y: 10, width: 90, height: 40 },
        }),
        makeEl({
          path: [1],
          order: 1,
          selector: 'rect#b',
          bbox: { x: 60, y: 20, width: 80, height: 40 },
          viewBoxCheckBox: { x: 60, y: 20, width: 80, height: 40 },
        }),
        makeEl({
          path: [2],
          order: 2,
          tag: 'text',
          selector: 'text#lbl',
          closedShape: false,
          isText: true,
          hasTextContent: true,
          bbox: { x: 55, y: 26, width: 100, height: 16 },
          viewBoxCheckBox: { x: 55, y: 26, width: 100, height: 16 },
        }),
      ],
      edges: [
        {
          path: [3],
          order: 3,
          selector: 'line#conn',
          bbox: { x: 0, y: 30, width: 200, height: 1 },
          points: [
            { x: 0, y: 30 },
            { x: 80, y: 30 },
            { x: 200, y: 30 },
          ],
        },
      ],
    };

    const result = evaluateRenderedProbe({
      parsed,
      profile: 'diagram',
      profileSource: 'flag',
      rawProbe,
    });
    const ruleIds = new Set(result.diagnostics.map((d) => d.ruleId));

    expect(ruleIds.has('miter/diagram/viewbox-clipping')).toBe(true);
    expect(ruleIds.has('miter/diagram/element-collision')).toBe(true);
    expect(ruleIds.has('miter/diagram/text-bbox-overflow')).toBe(true);
    expect(ruleIds.has('miter/diagram/edge-crosses-text')).toBe(true);
  });

  it('skips viewbox-clipping cleanly when viewBox is null and skips diagram-only rules on icon profile', () => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="24" height="24"/></svg>';
    const parsed = parseSvg(svg, 'icon.svg');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) throw new Error('Expected SVG to parse');

    const rawProbe: ProbeRawResult = {
      hasSvg: true,
      viewBox: null,
      naturalSize: { width: 24, height: 24 },
      defsIds: [],
      resolvedFonts: [],
      elements: [
        makeEl({
          path: [0],
          bbox: { x: -5, y: -5, width: 40, height: 40 },
          viewBoxCheckBox: { x: -5, y: -5, width: 40, height: 40 },
        }),
      ],
      edges: [],
    };

    const result = evaluateRenderedProbe({
      parsed,
      profile: 'icon',
      profileSource: 'flag',
      rawProbe,
    });

    expect(result.diagnostics).toEqual([]);
    const skippedReasons = new Map(result.skippedRules.map((s) => [s.ruleId, s.reason]));
    expect(skippedReasons.get('miter/diagram/text-bbox-overflow')).toBe('PROFILE_EXCLUDED');
    expect(skippedReasons.get('miter/diagram/element-collision')).toBe('PROFILE_EXCLUDED');
    expect(skippedReasons.get('miter/diagram/edge-crosses-text')).toBe('PROFILE_EXCLUDED');
  });

  it('ships zero node: imports across browser.js and its imported dist chunks', () => {
    const queue = ['browser.js'];
    const visited = new Set<string>();
    const violations: string[] = [];

    while (queue.length > 0) {
      const rel = queue.shift();
      if (!rel || visited.has(rel)) continue;
      visited.add(rel);

      const fullPath = path.resolve(DIST_DIR, rel);
      expect(fs.existsSync(fullPath), `missing built chunk ${rel}`).toBe(true);
      const code = fs.readFileSync(fullPath, 'utf8');
      if (NODE_IMPORT_RE.test(code)) {
        violations.push(`${rel} imports a node:* module`);
      }

      for (const match of code.matchAll(RELATIVE_IMPORT_RE)) {
        const spec = match[1];
        if (!spec) continue;
        const nextRel = path.relative(DIST_DIR, path.resolve(path.dirname(fullPath), spec));
        if (!visited.has(nextRel)) {
          queue.push(nextRel);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
