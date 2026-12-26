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

  it('parses valid SVG with XML prolog, comments, and self-closing root', () => {
    const svg =
      '<?xml version="1.0" encoding="UTF-8"?>\n<!-- header -->\n<svg viewBox="0 0 24 24"/>\n';
    const res = parseSvg(svg, 'icon.svg');
    if (!res.ok) {
      throw new Error(`Expected parseSvg to succeed, got: ${res.fatal.message}`);
    }
    expect(res.root.name).toBe('svg');
    expect(res.root.attribs['viewBox']).toBe('0 0 24 24');
    expect(res.styles).toEqual([]);
    expect(res.indexToLineCol(res.root.startIndex ?? 0)).toEqual({ line: 3, column: 1 });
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

  it('extracts CSS inside CDATA <style> blocks with accurate offsets', () => {
    const svg =
      '<svg viewBox="0 0 24 24"><style><![CDATA[.x { stroke: currentColor; }]]></style></svg>';
    const res = parseSvg(svg, 'cdata.svg');
    if (!res.ok) {
      throw new Error(`Expected parseSvg to succeed, got: ${res.fatal.message}`);
    }
    expect(res.styles).toHaveLength(1);
    expect(res.styles[0]?.cssText).toBe('.x { stroke: currentColor; }');
    expect(res.styles[0]?.ast).not.toBeNull();
  });
});
