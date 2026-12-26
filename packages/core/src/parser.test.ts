import { describe, expect, it } from 'vite-plus/test';
import { parseSvg } from './parser.js';

describe('parseSvg', () => {
  it('returns MTR-PARSE-001 for empty, truncated XML, or HTML input', () => {
    const invalidInputs = [
      '',
      '   \n\t  ',
      '<svg><rect',
      '<svg><g><rect/></svg>',
      '<svg></rect></svg>',
      '<svg></svg><rect/>',
      '<svg></svg>trailing garbage',
      '<svg><!-- unclosed comment',
      '<svg viewBox="0 0 24 24"></svg><![CDATA[',
      '<div>not an svg</div>',
      '<!doctype html><html><body>hi</body></html>',
    ];

    for (const bad of invalidInputs) {
      const res = parseSvg(bad, 'bad.svg');
      expect(res.ok).toBe(false);
      expect(res).toMatchObject({
        ok: false,
        fatal: {
          code: 'MTR-PARSE-001',
          file: 'bad.svg',
        },
      });
    }
  });

  it('parses valid SVG with XML prolog, comments, closing tag whitespace, trailing PIs, and self-closing root', () => {
    const validCases = [
      '<?xml version="1.0" encoding="UTF-8"?>\n<!-- header -->\n<svg viewBox="0 0 24 24"/>\n',
      '<svg viewBox="0 0 24 24"></svg >',
      '<svg viewBox="0 0 24 24"></svg\n>',
      '<svg viewBox="0 0 24 24"></svg><?target data?>',
      '<svg viewBox="0 0 24 24"></svg><!-- trailing -->',
    ];

    for (const svg of validCases) {
      const res = parseSvg(svg, 'icon.svg');
      if (!res.ok) {
        throw new Error(`Expected parseSvg to succeed for ${svg}, got: ${res.fatal.message}`);
      }
      expect(res.root.name).toBe('svg');
      expect(res.root.attribs['viewBox']).toBe('0 0 24 24');
      expect(res.styles).toEqual([]);
    }

    const prologSvg = validCases[0] ?? '';
    const prologRes = parseSvg(prologSvg, 'icon.svg');
    if (!prologRes.ok) {
      throw new Error('Expected prolog SVG to parse');
    }
    expect(prologRes.indexToLineCol(prologRes.root.startIndex ?? 0)).toEqual({
      line: 3,
      column: 1,
    });
  });

  it('preserves exact line/column offsets and parses inline <style> blocks with css-tree positions', () => {
    const svg = [
      '<svg viewBox="0 0 100 100">',
      '  <style>',
      '    .bar { fill: #ff0000; transform-box: fill-box; }',
      '  </style>',
      '  <rect class="bar" x="10" y="10" width="20" height="20"/>',
      '</svg>',
    ].join('\n');

    const res = parseSvg(svg, 'bar.svg');
    if (!res.ok) {
      throw new Error(`Expected parseSvg to succeed, got: ${res.fatal.message}`);
    }
    expect(res.styles).toHaveLength(1);
    const styleBlock = res.styles[0];
    if (!styleBlock) {
      throw new Error('Expected style block');
    }
    expect(styleBlock.cssText).toContain('.bar');
    expect(styleBlock.ast).not.toBeNull();
    expect(styleBlock.parseErrors).toEqual([]);

    const rectIdx = svg.indexOf('<rect');
    expect(res.indexToLineCol(rectIdx)).toEqual({ line: 5, column: 3 });
  });

  it('extracts CSS inside CDATA <style> blocks with accurate offsets and parseError line:column', () => {
    const svg =
      '<svg viewBox="0 0 24 24"><style><![CDATA[.x { stroke: currentColor; }]]></style></svg>';
    const res = parseSvg(svg, 'cdata.svg');
    if (!res.ok) {
      throw new Error(`Expected parseSvg to succeed, got: ${res.fatal.message}`);
    }
    expect(res.styles).toHaveLength(1);
    expect(res.styles[0]?.cssText).toBe('.x { stroke: currentColor; }');
    expect(res.styles[0]?.contentStartIndex).toBe(41);
    expect(res.styles[0]?.ast).not.toBeNull();

    const mixedSvg =
      '<svg><style>\n  <![CDATA[\n    @media (min-width: ) {}\n  ]]>\n</style></svg>';
    const mixedRes = parseSvg(mixedSvg, 'mixed-cdata.svg');
    if (!mixedRes.ok) {
      throw new Error(`Expected parseSvg to succeed, got: ${mixedRes.fatal.message}`);
    }
    expect(mixedRes.styles).toHaveLength(1);
    expect(mixedRes.styles[0]?.parseErrors[0]).toMatchObject({
      line: 3,
      column: 24,
    });

    const boundarySvg = '<svg><style>\n<![CDATA[}]]></style></svg>';
    const boundaryRes = parseSvg(boundarySvg, 'boundary-cdata.svg');
    if (!boundaryRes.ok) {
      throw new Error(`Expected parseSvg to succeed, got: ${boundaryRes.fatal.message}`);
    }
    expect(boundaryRes.styles).toHaveLength(1);
    expect(boundaryRes.styles[0]?.parseErrors[0]).toMatchObject({
      line: 2,
      column: 10,
    });
  });
});
