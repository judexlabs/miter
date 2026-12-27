import * as cssTree from '../../css-tree.js';
import type { CssNode, Declaration } from 'css-tree';
import type { Diagnostic, DiagnosticLocation } from '../../diagnostics.js';
import {
  createDiagnostic,
  getElementLocation,
  parseCssFragment,
  walkElements,
} from '../helpers.js';
import type { StaticRule, StaticRuleContext } from '../types.js';

const NO_HARDCODED_COLOR_ID = 'miter/core/no-hardcoded-color';

const COLOR_ATTRS = new Set([
  'fill',
  'stroke',
  'stop-color',
  'flood-color',
  'lighting-color',
  'color',
  'solid-color',
]);

const COLOR_CSS_PROPS = new Set([
  ...COLOR_ATTRS,
  'background',
  'background-color',
  'border',
  'border-color',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline',
  'outline-color',
  'box-shadow',
  'text-decoration-color',
  'caret-color',
  'accent-color',
]);

const COLOR_FUNCTIONS = new Set([
  'rgb',
  'rgba',
  'hsl',
  'hsla',
  'hwb',
  'lab',
  'lch',
  'oklab',
  'oklch',
  'color',
  'device-cmyk',
]);

const CSS_NAMED_COLORS = new Set([
  'aliceblue',
  'antiquewhite',
  'aqua',
  'aquamarine',
  'azure',
  'beige',
  'bisque',
  'black',
  'blanchedalmond',
  'blue',
  'blueviolet',
  'brown',
  'burlywood',
  'cadetblue',
  'chartreuse',
  'chocolate',
  'coral',
  'cornflowerblue',
  'cornsilk',
  'crimson',
  'cyan',
  'darkblue',
  'darkcyan',
  'darkgoldenrod',
  'darkgray',
  'darkgreen',
  'darkgrey',
  'darkkhaki',
  'darkmagenta',
  'darkolivegreen',
  'darkorange',
  'darkorchid',
  'darkred',
  'darksalmon',
  'darkseagreen',
  'darkslateblue',
  'darkslategray',
  'darkslategrey',
  'darkturquoise',
  'darkviolet',
  'deeppink',
  'deepskyblue',
  'dimgray',
  'dimgrey',
  'dodgerblue',
  'firebrick',
  'floralwhite',
  'forestgreen',
  'fuchsia',
  'gainsboro',
  'ghostwhite',
  'gold',
  'goldenrod',
  'gray',
  'green',
  'greenyellow',
  'grey',
  'honeydew',
  'hotpink',
  'indianred',
  'indigo',
  'ivory',
  'khaki',
  'lavender',
  'lavenderblush',
  'lawngreen',
  'lemonchiffon',
  'lightblue',
  'lightcoral',
  'lightcyan',
  'lightgoldenrodyellow',
  'lightgray',
  'lightgreen',
  'lightgrey',
  'lightpink',
  'lightsalmon',
  'lightseagreen',
  'lightskyblue',
  'lightslategray',
  'lightslategrey',
  'lightsteelblue',
  'lightyellow',
  'lime',
  'limegreen',
  'linen',
  'magenta',
  'maroon',
  'mediumaquamarine',
  'mediumblue',
  'mediumorchid',
  'mediumpurple',
  'mediumseagreen',
  'mediumslateblue',
  'mediumspringgreen',
  'mediumturquoise',
  'mediumvioletred',
  'midnightblue',
  'mintcream',
  'mistyrose',
  'moccasin',
  'navajowhite',
  'navy',
  'oldlace',
  'olive',
  'olivedrab',
  'orange',
  'orangered',
  'orchid',
  'palegoldenrod',
  'palegreen',
  'paleturquoise',
  'palevioletred',
  'papayawhip',
  'peachpuff',
  'peru',
  'pink',
  'plum',
  'powderblue',
  'purple',
  'rebeccapurple',
  'red',
  'rosybrown',
  'royalblue',
  'saddlebrown',
  'salmon',
  'sandybrown',
  'seagreen',
  'seashell',
  'sienna',
  'silver',
  'skyblue',
  'slateblue',
  'slategray',
  'slategrey',
  'snow',
  'springgreen',
  'steelblue',
  'tan',
  'teal',
  'thistle',
  'tomato',
  'turquoise',
  'violet',
  'wheat',
  'white',
  'whitesmoke',
  'yellow',
  'yellowgreen',
]);

function findHardcodedColorToken(valueNode: CssNode): string | null {
  let found: string | null = null;

  cssTree.walk(valueNode, {
    enter(node: CssNode) {
      if (found !== null) {
        return cssTree.walk.break;
      }
      if (node.type === 'Function') {
        const lowerName = node.name.toLowerCase();
        if (lowerName === 'var' || lowerName === 'url') {
          return cssTree.walk.skip;
        }
        if (COLOR_FUNCTIONS.has(lowerName)) {
          found = cssTree.generate(node);
          return cssTree.walk.break;
        }
        return undefined;
      }
      if (node.type === 'Hash') {
        found = `#${node.value}`;
        return cssTree.walk.break;
      }
      if (node.type === 'Identifier' && CSS_NAMED_COLORS.has(node.name.toLowerCase())) {
        found = node.name;
        return cssTree.walk.break;
      }
      return undefined;
    },
  });

  return found;
}

function inspectColorDeclaration(
  decl: Declaration,
  ctx: StaticRuleContext,
  location: DiagnosticLocation,
  source: 'style-tag' | 'inline-style',
): Diagnostic | null {
  const prop = decl.property.toLowerCase();
  if (!COLOR_CSS_PROPS.has(prop)) {
    return null;
  }
  const valueNode =
    decl.value.type === 'Raw' ? parseCssFragment(decl.value.value, 'value').ast : decl.value;
  if (!valueNode) {
    return null;
  }
  const token = findHardcodedColorToken(valueNode);
  if (token === null) {
    return null;
  }
  const valueText = cssTree.generate(decl.value).trim();
  return createDiagnostic({
    ruleId: NO_HARDCODED_COLOR_ID,
    ctx,
    location,
    summary: `Hardcoded color "${token}" in CSS property "${prop}".`,
    evidence: {
      source,
      property: prop,
      token,
      value: valueText,
    },
  });
}

function checkNoHardcodedColor(ctx: StaticRuleContext): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];

  for (const styleBlock of ctx.parsed.styles) {
    if (!styleBlock.ast) {
      continue;
    }
    cssTree.walk(styleBlock.ast, {
      visit: 'Declaration',
      enter(decl) {
        const offset = decl.loc?.start.offset ?? 0;
        const pos = ctx.parsed.indexToLineCol(styleBlock.cssOffsetToSourceIndex(offset));
        const diag = inspectColorDeclaration(
          decl,
          ctx,
          { line: pos.line, column: pos.column, selector: 'style' },
          'style-tag',
        );
        if (diag) {
          diagnostics.push(diag);
        }
      },
    });
  }

  walkElements(ctx.parsed.root, (el) => {
    const location = getElementLocation(ctx.parsed, el);

    for (const [attr, rawValue] of Object.entries(el.attribs)) {
      const lowerAttr = attr.toLowerCase();
      if (!COLOR_ATTRS.has(lowerAttr)) {
        continue;
      }
      const trimmed = rawValue.trim();
      if (trimmed.length === 0) {
        continue;
      }
      const { ast: valueNode } = parseCssFragment(trimmed, 'value');
      if (!valueNode) {
        continue;
      }
      const token = findHardcodedColorToken(valueNode);
      if (token !== null) {
        diagnostics.push(
          createDiagnostic({
            ruleId: NO_HARDCODED_COLOR_ID,
            ctx,
            location,
            summary: `Hardcoded color "${token}" in attribute "${attr}".`,
            evidence: {
              source: 'attribute',
              attribute: attr,
              token,
              value: trimmed,
            },
          }),
        );
      }
    }

    const inlineStyle = el.attribs['style'];
    if (inlineStyle && inlineStyle.trim().length > 0) {
      const { ast: declList } = parseCssFragment(inlineStyle, 'declarationList');
      if (!declList) {
        return;
      }
      cssTree.walk(declList, {
        visit: 'Declaration',
        enter(decl) {
          const diag = inspectColorDeclaration(decl, ctx, location, 'inline-style');
          if (diag) {
            diagnostics.push(diag);
          }
        },
      });
    }
  });

  return diagnostics;
}

export const COLOR_RULES: readonly StaticRule[] = [
  { id: NO_HARDCODED_COLOR_ID, checkFile: checkNoHardcodedColor },
];
