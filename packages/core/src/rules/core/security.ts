import * as cssTree from '../../css-tree.js';
import type { CssNode } from 'css-tree';
import type { Diagnostic, DiagnosticLocation } from '../../diagnostics.js';
import {
  createDiagnostic,
  getElementLocation,
  parseCssFragment,
  walkElements,
} from '../helpers.js';
import type { StaticRule, StaticRuleContext } from '../types.js';

const NO_UNSAFE_EMBED_ID = 'miter/core/no-unsafe-embed';
const STANDALONE_CAMO_SAFE_ID = 'miter/core/standalone-camo-safe';
const NO_FOREIGN_OBJECT_EXPORT_ID = 'miter/core/no-foreign-object-export';

const URI_ATTRS = new Set(['href', 'xlink:href', 'src', 'action', 'formaction', 'data', 'poster']);

const CSS_VALUE_ATTRS = new Set([
  'fill',
  'stroke',
  'stop-color',
  'flood-color',
  'lighting-color',
  'color',
  'solid-color',
  'opacity',
  'fill-opacity',
  'stroke-opacity',
  'stroke-width',
  'font-family',
  'font-size',
  'transform',
  'clip-path',
  'mask',
  'filter',
  'marker-start',
  'marker-mid',
  'marker-end',
  'background',
  'cursor',
]);

const URL_FUNC_ATTRS = new Set([
  'fill',
  'stroke',
  'clip-path',
  'mask',
  'filter',
  'marker-start',
  'marker-mid',
  'marker-end',
  'background',
  'cursor',
]);

function isJavaScriptUri(raw: string): boolean {
  let compact = '';
  for (let i = 0; i < raw.length; i += 1) {
    if (raw.charCodeAt(i) > 32) {
      compact += raw[i] ?? '';
    }
  }
  return /^javascript:/i.test(compact);
}

function isExternalHttpUrl(raw: string): boolean {
  return /^https?:\/\//i.test(raw.trim());
}

const RAW_URL_TOKEN_RE = /url\(\s*(?:'([^']*)'|"([^"]*)"|((?:[^()]|\([^()]*\))*))\s*\)/gi;

function scanRawUrlTokens(
  rawValue: string,
  ctx: StaticRuleContext,
  toLocation: (offset: number) => DiagnosticLocation,
  source: 'style-tag' | 'inline-style' | 'attribute',
): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  for (const match of rawValue.matchAll(RAW_URL_TOKEN_RE)) {
    const urlValue = (match[1] ?? match[2] ?? match[3] ?? '').trim();
    const offset = match.index;
    if (isJavaScriptUri(urlValue)) {
      diagnostics.push(
        createDiagnostic({
          ruleId: NO_UNSAFE_EMBED_ID,
          ctx,
          location: toLocation(offset),
          summary: 'Forbidden javascript: URI in CSS url().',
          evidence: { kind: 'javascript-uri', source, value: urlValue },
        }),
      );
    } else if (isExternalHttpUrl(urlValue)) {
      diagnostics.push(
        createDiagnostic({
          ruleId: NO_UNSAFE_EMBED_ID,
          ctx,
          location: toLocation(offset),
          summary: `Forbidden external resource URL "${urlValue}" in CSS url().`,
          evidence: { kind: 'external-url', source, value: urlValue },
        }),
      );
    }
  }
  return diagnostics;
}

function scanCssAstForUnsafeUrls(
  ast: CssNode,
  ctx: StaticRuleContext,
  toLocation: (offset: number) => DiagnosticLocation,
  source: 'style-tag' | 'inline-style' | 'attribute',
): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];

  cssTree.walk(ast, {
    enter(node: CssNode) {
      if (node.type === 'Declaration' && node.value.type === 'Raw') {
        const baseOffset = node.value.loc?.start.offset ?? node.loc?.start.offset ?? 0;
        const { ast: rawValueAst } = parseCssFragment(node.value.value, 'value');
        if (rawValueAst) {
          diagnostics.push(
            ...scanCssAstForUnsafeUrls(
              rawValueAst,
              ctx,
              (innerOffset) => toLocation(baseOffset + innerOffset),
              source,
            ),
          );
        } else {
          diagnostics.push(
            ...scanRawUrlTokens(
              node.value.value,
              ctx,
              (innerOffset) => toLocation(baseOffset + innerOffset),
              source,
            ),
          );
        }
        return cssTree.walk.skip;
      }

      if (node.type === 'Atrule' && node.name.toLowerCase() === 'import') {
        const offset = node.loc?.start.offset ?? 0;
        diagnostics.push(
          createDiagnostic({
            ruleId: NO_UNSAFE_EMBED_ID,
            ctx,
            location: toLocation(offset),
            summary: 'CSS @import rule is forbidden inside SVG documents.',
            evidence: {
              kind: 'css-import',
              source,
              value: cssTree.generate(node).trim(),
            },
          }),
        );
        return cssTree.walk.skip;
      }

      if (node.type === 'Url') {
        const urlValue = node.value.trim();
        if (isJavaScriptUri(urlValue)) {
          const offset = node.loc?.start.offset ?? 0;
          diagnostics.push(
            createDiagnostic({
              ruleId: NO_UNSAFE_EMBED_ID,
              ctx,
              location: toLocation(offset),
              summary: 'Forbidden javascript: URI in CSS url().',
              evidence: {
                kind: 'javascript-uri',
                source,
                value: urlValue,
              },
            }),
          );
        } else if (isExternalHttpUrl(urlValue)) {
          const offset = node.loc?.start.offset ?? 0;
          diagnostics.push(
            createDiagnostic({
              ruleId: NO_UNSAFE_EMBED_ID,
              ctx,
              location: toLocation(offset),
              summary: `Forbidden external resource URL "${urlValue}" in CSS url().`,
              evidence: {
                kind: 'external-url',
                source,
                value: urlValue,
              },
            }),
          );
        }
      }
      return undefined;
    },
  });

  return diagnostics;
}

function checkNoUnsafeEmbed(ctx: StaticRuleContext): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];

  for (const styleBlock of ctx.parsed.styles) {
    if (!styleBlock.ast) {
      continue;
    }
    diagnostics.push(
      ...scanCssAstForUnsafeUrls(
        styleBlock.ast,
        ctx,
        (offset) => {
          const pos = ctx.parsed.indexToLineCol(styleBlock.cssOffsetToSourceIndex(offset));
          return { line: pos.line, column: pos.column, selector: 'style' };
        },
        'style-tag',
      ),
    );
  }

  walkElements(ctx.parsed.root, (el) => {
    const location = getElementLocation(ctx.parsed, el);

    if (el.name.toLowerCase() === 'script') {
      diagnostics.push(
        createDiagnostic({
          ruleId: NO_UNSAFE_EMBED_ID,
          ctx,
          location,
          summary: 'Forbidden <script> element inside SVG document.',
          evidence: { kind: 'script-tag' },
        }),
      );
    }

    for (const [attr, value] of Object.entries(el.attribs)) {
      const lowerAttr = attr.toLowerCase();
      if (lowerAttr === 'xmlns' || lowerAttr.startsWith('xmlns:')) {
        continue;
      }

      if (/^on[a-z]/i.test(lowerAttr)) {
        diagnostics.push(
          createDiagnostic({
            ruleId: NO_UNSAFE_EMBED_ID,
            ctx,
            location,
            summary: `Forbidden inline event handler attribute "${attr}".`,
            evidence: { kind: 'event-handler', attribute: attr },
          }),
        );
        continue;
      }

      if (URI_ATTRS.has(lowerAttr)) {
        if (isJavaScriptUri(value)) {
          diagnostics.push(
            createDiagnostic({
              ruleId: NO_UNSAFE_EMBED_ID,
              ctx,
              location,
              summary: `Forbidden javascript: URI in attribute "${attr}".`,
              evidence: { kind: 'javascript-uri', attribute: attr, value },
            }),
          );
        } else if (isExternalHttpUrl(value)) {
          diagnostics.push(
            createDiagnostic({
              ruleId: NO_UNSAFE_EMBED_ID,
              ctx,
              location,
              summary: `Forbidden external resource URL "${value}" in attribute "${attr}".`,
              evidence: { kind: 'external-url', attribute: attr, value },
            }),
          );
        }
        continue;
      }

      if (lowerAttr === 'style' && value.trim().length > 0) {
        const { ast: declList } = parseCssFragment(value, 'declarationList');
        if (declList) {
          diagnostics.push(
            ...scanCssAstForUnsafeUrls(declList, ctx, () => location, 'inline-style'),
          );
        } else {
          diagnostics.push(...scanRawUrlTokens(value, ctx, () => location, 'inline-style'));
        }
        continue;
      }

      if (URL_FUNC_ATTRS.has(lowerAttr) && /url\s*\(/i.test(value)) {
        const { ast: valAst } = parseCssFragment(value, 'value');
        if (valAst) {
          diagnostics.push(...scanCssAstForUnsafeUrls(valAst, ctx, () => location, 'attribute'));
        } else {
          diagnostics.push(...scanRawUrlTokens(value, ctx, () => location, 'attribute'));
        }
      }
    }
  });

  return diagnostics;
}

function scanCssAstForVars(
  ast: CssNode,
  ctx: StaticRuleContext,
  toLocation: (offset: number) => DiagnosticLocation,
  source: 'style-tag' | 'inline-style' | 'attribute',
  attribute?: string,
): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];

  cssTree.walk(ast, {
    enter(node: CssNode) {
      if (node.type === 'Declaration' && node.value.type === 'Raw') {
        const baseOffset = node.value.loc?.start.offset ?? node.loc?.start.offset ?? 0;
        const { ast: rawValueAst } = parseCssFragment(node.value.value, 'value');
        if (rawValueAst) {
          diagnostics.push(
            ...scanCssAstForVars(
              rawValueAst,
              ctx,
              (innerOffset) => toLocation(baseOffset + innerOffset),
              source,
              attribute,
            ),
          );
        }
        return cssTree.walk.skip;
      }

      if (node.type === 'Function' && node.name.toLowerCase() === 'var') {
        const expr = cssTree.generate(node);
        const offset = node.loc?.start.offset ?? 0;
        diagnostics.push(
          createDiagnostic({
            ruleId: STANDALONE_CAMO_SAFE_ID,
            ctx,
            location: toLocation(offset),
            summary:
              attribute !== undefined
                ? `CSS custom property "${expr}" in attribute "${attribute}" is forbidden in standalone Camo-safe SVGs.`
                : source === 'inline-style'
                  ? `CSS custom property "${expr}" in inline style is forbidden in standalone Camo-safe SVGs.`
                  : `CSS custom property "${expr}" is forbidden in standalone Camo-safe SVGs.`,
            evidence:
              attribute !== undefined
                ? { kind: 'css-var', source, attribute, value: expr }
                : { kind: 'css-var', source, value: expr },
          }),
        );
        return cssTree.walk.skip;
      }
      return undefined;
    },
  });

  return diagnostics;
}

function checkStandaloneCamoSafe(ctx: StaticRuleContext): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];

  for (const styleBlock of ctx.parsed.styles) {
    if (!styleBlock.ast) {
      continue;
    }
    diagnostics.push(
      ...scanCssAstForVars(
        styleBlock.ast,
        ctx,
        (offset) => {
          const pos = ctx.parsed.indexToLineCol(styleBlock.cssOffsetToSourceIndex(offset));
          return { line: pos.line, column: pos.column, selector: 'style' };
        },
        'style-tag',
      ),
    );
  }

  walkElements(ctx.parsed.root, (el) => {
    const location = getElementLocation(ctx.parsed, el);

    if (el.name.toLowerCase() === 'foreignobject') {
      diagnostics.push(
        createDiagnostic({
          ruleId: STANDALONE_CAMO_SAFE_ID,
          ctx,
          location,
          summary: '<foreignObject> is forbidden in standalone Camo-safe SVGs.',
          evidence: { kind: 'foreign-object' },
        }),
      );
    }

    for (const [attr, value] of Object.entries(el.attribs)) {
      const lowerAttr = attr.toLowerCase();
      if (lowerAttr === 'style' && value.trim().length > 0) {
        const { ast: declList } = parseCssFragment(value, 'declarationList');
        if (declList) {
          diagnostics.push(...scanCssAstForVars(declList, ctx, () => location, 'inline-style'));
        }
        continue;
      }

      if (CSS_VALUE_ATTRS.has(lowerAttr) && /var\s*\(/i.test(value)) {
        const { ast: valAst } = parseCssFragment(value, 'value');
        if (valAst) {
          diagnostics.push(...scanCssAstForVars(valAst, ctx, () => location, 'attribute', attr));
        }
      }
    }
  });

  return diagnostics;
}

function checkNoForeignObjectExport(ctx: StaticRuleContext): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  walkElements(ctx.parsed.root, (el) => {
    if (el.name.toLowerCase() === 'foreignobject') {
      diagnostics.push(
        createDiagnostic({
          ruleId: NO_FOREIGN_OBJECT_EXPORT_ID,
          ctx,
          location: getElementLocation(ctx.parsed, el),
          summary: `<foreignObject> inside ${ctx.profile} SVG causes inconsistent browser layout and broken exports.`,
          evidence: { profile: ctx.profile },
        }),
      );
    }
  });
  return diagnostics;
}

export const SECURITY_RULES: readonly StaticRule[] = [
  { id: NO_UNSAFE_EMBED_ID, checkFile: checkNoUnsafeEmbed },
  { id: STANDALONE_CAMO_SAFE_ID, checkFile: checkStandaloneCamoSafe },
  { id: NO_FOREIGN_OBJECT_EXPORT_ID, checkFile: checkNoForeignObjectExport },
];
