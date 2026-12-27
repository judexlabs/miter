import type { ProbeElement, ProbeRawEdge, ProbeRawResult, ProbeRect } from './probe-types.js';

export function probeSvgDocument(
  doc: Document,
  options?: { includeStrokeInViewBox?: boolean },
): ProbeRawResult {
  const INCLUDE_STROKE = Boolean(options?.includeStrokeInViewBox);
  const SKIP_SUBTREE = new Set([
    'defs',
    'clippath',
    'mask',
    'pattern',
    'marker',
    'symbol',
    'lineargradient',
    'radialgradient',
    'filter',
    'title',
    'desc',
    'metadata',
    'style',
    'script',
  ]);
  const DEFS_CONTAINERS = new Set([
    'clippath',
    'mask',
    'pattern',
    'marker',
    'lineargradient',
    'radialgradient',
    'filter',
    'symbol',
  ]);
  const SHAPE_TAGS = new Set(['rect', 'circle', 'ellipse', 'polygon', 'path']);
  const GRAPHIC_TAGS = new Set([
    'rect',
    'circle',
    'ellipse',
    'line',
    'polyline',
    'polygon',
    'path',
    'text',
    'image',
    'use',
  ]);
  const VALID_ROLES = new Set(['bg', 'backdrop', 'decor', 'edge', 'node']);
  const URL_FRAG_RE = /url\(\s*['"]?#([^'"\s)]+)['"]?\s*\)/i;
  const view = doc.defaultView;

  const svgRoot = (
    doc.documentElement && doc.documentElement.localName === 'svg'
      ? doc.documentElement
      : doc.querySelector('svg')
  ) as SVGSVGElement | null;

  if (!svgRoot) {
    return {
      hasSvg: false,
      viewBox: null,
      naturalSize: { width: 1, height: 1 },
      elements: [],
      edges: [],
      defsIds: [],
      resolvedFonts: [],
    };
  }

  let viewBox: ProbeRect | null = null;
  if (svgRoot.hasAttribute('viewBox') && svgRoot.viewBox && svgRoot.viewBox.baseVal) {
    const vb = svgRoot.viewBox.baseVal;
    if (
      Number.isFinite(vb.x) &&
      Number.isFinite(vb.y) &&
      Number.isFinite(vb.width) &&
      Number.isFinite(vb.height) &&
      vb.width > 0 &&
      vb.height > 0
    ) {
      viewBox = { x: vb.x, y: vb.y, width: vb.width, height: vb.height };
    }
  }

  const clientRect = svgRoot.getBoundingClientRect();
  const rawW = clientRect.width > 0 ? clientRect.width : viewBox ? viewBox.width : 100;
  const rawH = clientRect.height > 0 ? clientRect.height : viewBox ? viewBox.height : 100;
  const naturalSize = {
    width: Math.max(1, Math.min(4096, Math.ceil(rawW))),
    height: Math.max(1, Math.min(4096, Math.ceil(rawH))),
  };

  const elementsById = new Map<string, Element>();
  const defsIds: string[] = [];
  const seenDefsIds = new Set<string>();
  const collectMetadata = (el: Element, inDefs: boolean): void => {
    const tag = el.localName.toLowerCase();
    const id = (el.getAttribute('id') || '').trim();
    if (id && !elementsById.has(id)) elementsById.set(id, el);
    if ((inDefs || DEFS_CONTAINERS.has(tag)) && id && !seenDefsIds.has(id)) {
      seenDefsIds.add(id);
      defsIds.push(id);
    }
    const nextInDefs = inDefs || tag === 'defs';
    for (const child of el.children) collectMetadata(child, nextInDefs);
  };
  collectMetadata(svgRoot, false);

  const rootCtm = typeof svgRoot.getScreenCTM === 'function' ? svgRoot.getScreenCTM() : null;
  const rootDet = rootCtm ? rootCtm.a * rootCtm.d - rootCtm.b * rootCtm.c : 0;
  if (!rootCtm || !Number.isFinite(rootDet) || Math.abs(rootDet) < 1e-12) {
    return {
      hasSvg: true,
      viewBox,
      naturalSize,
      elements: [],
      edges: [],
      defsIds,
      resolvedFonts: [],
    };
  }
  let invRootCtm: DOMMatrix | null = null;
  try {
    invRootCtm = rootCtm.inverse();
  } catch {
    invRootCtm = null;
  }
  if (!invRootCtm) {
    return {
      hasSvg: true,
      viewBox,
      naturalSize,
      elements: [],
      edges: [],
      defsIds,
      resolvedFonts: [],
    };
  }

  const getStyle = (el: Element): CSSStyleDeclaration => {
    if (view && typeof view.getComputedStyle === 'function') {
      return view.getComputedStyle(el);
    }
    return getComputedStyle(el);
  };

  const parseAlpha = (colorStr: string): number => {
    if (!colorStr) return 1;
    const lower = colorStr.trim().toLowerCase();
    if (lower === 'transparent' || lower === 'none') return 0;
    const match = /^rgba?\(([^)]+)\)$/.exec(lower);
    if (!match) return 1;
    const inner = (match[1] || '').trim();
    const slashIdx = inner.indexOf('/');
    if (slashIdx !== -1) {
      const aPart = inner.slice(slashIdx + 1).trim();
      const parsed = aPart.endsWith('%') ? parseFloat(aPart) / 100 : parseFloat(aPart);
      return Number.isFinite(parsed) ? parsed : 1;
    }
    const parts = inner.split(',').map((p) => p.trim());
    if (parts.length === 4) {
      const parsed = parseFloat(parts[3] || '');
      return Number.isFinite(parsed) ? parsed : 1;
    }
    return 1;
  };

  const makeSelector = (el: Element): string => {
    const tag = el.localName.toLowerCase();
    const id = (el.getAttribute('id') || '').trim();
    if (id) return tag + '#' + id;
    const cls = (el.getAttribute('class') || '').trim().split(/\s+/)[0];
    return cls ? tag + '.' + cls : tag;
  };

  const transformPoint = (x: number, y: number, matrix: DOMMatrix): { x: number; y: number } => {
    const pt = svgRoot.createSVGPoint();
    pt.x = x;
    pt.y = y;
    const mapped = pt.matrixTransform(matrix);
    return { x: mapped.x, y: mapped.y };
  };

  const transformBox = (box: ProbeRect, matrix: DOMMatrix): ProbeRect => {
    const pts = [
      transformPoint(box.x, box.y, matrix),
      transformPoint(box.x + box.width, box.y, matrix),
      transformPoint(box.x, box.y + box.height, matrix),
      transformPoint(box.x + box.width, box.y + box.height, matrix),
    ];
    const minX = Math.min(...pts.map((p) => p.x));
    const minY = Math.min(...pts.map((p) => p.y));
    const maxX = Math.max(...pts.map((p) => p.x));
    const maxY = Math.max(...pts.map((p) => p.y));
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  };

  const isNonNone = (val: string | null | undefined): boolean => {
    const clean = (val || '').trim().toLowerCase();
    return clean !== '' && clean !== 'none';
  };

  const hasClipOrMask = (el: Element, style: CSSStyleDeclaration): boolean =>
    isNonNone(el.getAttribute('clip-path')) ||
    isNonNone(el.getAttribute('mask')) ||
    isNonNone(style.clipPath) ||
    isNonNone(style.mask);

  const checkPatternFill = (el: Element, style: CSSStyleDeclaration): boolean => {
    const m = URL_FRAG_RE.exec(el.getAttribute('fill') || '') || URL_FRAG_RE.exec(style.fill || '');
    const key = m?.[1];
    const target = key ? elementsById.get(key) : null;
    return Boolean(target && target.localName.toLowerCase() === 'pattern');
  };

  const getStrokeWidth = (style: CSSStyleDeclaration, el: Element): number => {
    const cssVal = parseFloat(style.strokeWidth || '');
    if (Number.isFinite(cssVal) && cssVal >= 0) return cssVal;
    const attrVal = parseFloat(el.getAttribute('stroke-width') || '');
    return Number.isFinite(attrVal) && attrVal >= 0 ? attrVal : 1;
  };

  const elements: ProbeElement[] = [];
  const edges: ProbeRawEdge[] = [];
  const textFonts: string[] = [];
  const seenFonts = new Set<string>();
  let orderCounter = 0;

  const addFontFamilies = (fontFamilyStr: string | null | undefined): void => {
    if (!fontFamilyStr) return;
    for (const part of fontFamilyStr.split(',')) {
      const cleaned = part.trim().replace(/^['"]|['"]$/g, '');
      if (cleaned && !seenFonts.has(cleaned)) {
        seenFonts.add(cleaned);
        textFonts.push(cleaned);
      }
    }
  };

  const walk = (
    el: Element,
    pathArr: number[],
    parentIgnored: boolean,
    parentRole: string | undefined,
    parentClipped: boolean,
    parentOpacity: number,
  ): void => {
    const tag = el.localName.toLowerCase();
    if (el !== svgRoot && SKIP_SUBTREE.has(tag)) return;
    const style = getStyle(el);
    if (style.display === 'none') return;

    const ignoreAttr = el.getAttribute('data-miter-ignore');
    const ignored =
      parentIgnored || (ignoreAttr !== null && ignoreAttr.trim().toLowerCase() !== 'false');
    const roleAttr = (el.getAttribute('data-miter-role') || '').trim().toLowerCase();
    const role = el === svgRoot ? undefined : VALID_ROLES.has(roleAttr) ? roleAttr : parentRole;
    const clipped = el === svgRoot ? false : parentClipped || hasClipOrMask(el, style);
    const ownOp = parseFloat(style.opacity || '1');
    const effOp = parentOpacity * (Number.isFinite(ownOp) ? ownOp : 1);
    const order = orderCounter++;
    const hiddenVis = style.visibility === 'hidden' || style.visibility === 'collapse';

    const graphicsEl = el as SVGGraphicsElement;
    if (
      el !== svgRoot &&
      !hiddenVis &&
      GRAPHIC_TAGS.has(tag) &&
      typeof graphicsEl.getBBox === 'function'
    ) {
      let localBox: DOMRect | null = null;
      try {
        localBox = graphicsEl.getBBox();
      } catch {
        localBox = null;
      }
      let elCtm: DOMMatrix | null = null;
      try {
        elCtm = typeof graphicsEl.getScreenCTM === 'function' ? graphicsEl.getScreenCTM() : null;
      } catch {
        elCtm = null;
      }
      if (
        localBox &&
        elCtm &&
        invRootCtm &&
        Number.isFinite(localBox.x) &&
        Number.isFinite(localBox.y) &&
        Number.isFinite(localBox.width) &&
        Number.isFinite(localBox.height) &&
        (localBox.width > 0 || localBox.height > 0)
      ) {
        const toViewBox = invRootCtm.multiply(elCtm);
        const bbox = transformBox(
          { x: localBox.x, y: localBox.y, width: localBox.width, height: localBox.height },
          toViewBox,
        );
        const strokeVal = (style.stroke || '').trim().toLowerCase();
        const strokeW = getStrokeWidth(style, el);
        const nonScaling =
          (style.vectorEffect || '').trim().toLowerCase() === 'non-scaling-stroke' ||
          (el.getAttribute('vector-effect') || '').trim().toLowerCase() === 'non-scaling-stroke';
        const viewBoxCheckBox =
          INCLUDE_STROKE && isNonNone(strokeVal) && strokeW > 0 && !nonScaling
            ? transformBox(
                {
                  x: localBox.x - strokeW * 0.5,
                  y: localBox.y - strokeW * 0.5,
                  width: localBox.width + strokeW,
                  height: localBox.height + strokeW,
                },
                toViewBox,
              )
            : bbox;

        const isText = tag === 'text';
        const hasTextContent = isText && (el.textContent || '').trim().length > 0;
        const dAttr = tag === 'path' ? el.getAttribute('d') || '' : '';
        const closedShape =
          (SHAPE_TAGS.has(tag) && tag !== 'path') || (tag === 'path' && /[Zz]/.test(dAttr));
        const isPatternFill = checkPatternFill(el, style);
        const fillCss = (style.fill || '').trim().toLowerCase();
        const fillOp = parseFloat(style.fillOpacity || '1');
        const fillAlpha = parseAlpha(fillCss);
        const hasFill =
          fillCss !== 'none' && fillCss !== 'transparent' && fillOp > 0 && fillAlpha > 0;
        const hasStroke = isNonNone(strokeVal) && strokeW > 0;
        const isInvisible = !hasFill && !hasStroke;
        const isOpaqueBackdrop =
          closedShape &&
          !ignored &&
          hasFill &&
          effOp > 0 &&
          (role === 'backdrop' ||
            (tag === 'rect' &&
              !isPatternFill &&
              effOp >= 0.99 &&
              fillOp >= 0.99 &&
              fillAlpha >= 0.99));
        const id = (el.getAttribute('id') || '').trim() || undefined;
        const selector = makeSelector(el);

        elements.push({
          path: pathArr.slice(),
          order,
          tag,
          id,
          selector,
          role,
          ignored,
          clipped,
          closedShape,
          isText,
          hasTextContent,
          isPatternFill,
          isInvisible,
          isOpaqueBackdrop,
          bbox,
          viewBoxCheckBox,
        });
        if (isText && hasTextContent) addFontFamilies(style.fontFamily);

        const geometryEl = el as SVGGeometryElement;
        if (
          !ignored &&
          role !== 'bg' &&
          role !== 'decor' &&
          role !== 'backdrop' &&
          role !== 'node' &&
          (tag === 'line' || tag === 'polyline' || tag === 'path') &&
          isNonNone(strokeVal) &&
          strokeW > 0 &&
          typeof geometryEl.getTotalLength === 'function' &&
          typeof geometryEl.getPointAtLength === 'function'
        ) {
          let totalLength = 0;
          try {
            totalLength = geometryEl.getTotalLength();
          } catch {
            totalLength = 0;
          }
          if (Number.isFinite(totalLength) && totalLength > 0) {
            const hasMarker =
              isNonNone(el.getAttribute('marker-start')) ||
              isNonNone(el.getAttribute('marker-end')) ||
              isNonNone(style.markerStart) ||
              isNonNone(style.markerEnd);
            const isOpenPath = tag === 'path' && (!/[Zz]/.test(dAttr) || fillCss === 'none');
            const isCanvasDivider =
              !hasMarker &&
              role !== 'edge' &&
              viewBox !== null &&
              ((bbox.height <= 2 && bbox.width >= viewBox.width * 0.85) ||
                (bbox.width <= 2 && bbox.height >= viewBox.height * 0.85));
            if (
              role === 'edge' ||
              hasMarker ||
              ((tag === 'line' || tag === 'polyline' || isOpenPath) &&
                totalLength >= 24 &&
                !isCanvasDivider)
            ) {
              const step = Math.min(4, Math.max(1, totalLength / 40));
              const sampleCount = Math.min(500, Math.max(1, Math.ceil(totalLength / step)));
              const points: Array<{ x: number; y: number }> = [];
              for (let i = 0; i <= sampleCount; i += 1) {
                const localPt = geometryEl.getPointAtLength(
                  i === sampleCount ? totalLength : (totalLength * i) / sampleCount,
                );
                points.push(transformPoint(localPt.x, localPt.y, toViewBox));
              }
              edges.push({ path: pathArr.slice(), order, selector, bbox, points });
            }
          }
        }
      }
    }

    for (let i = 0; i < el.children.length; i += 1) {
      const child = el.children[i];
      if (child) {
        walk(child, pathArr.concat(i), ignored, role, clipped, effOp);
      }
    }
  };

  walk(svgRoot, [], false, undefined, false, 1);

  if (textFonts.length === 0) addFontFamilies(getStyle(svgRoot).fontFamily);
  if (doc.fonts && typeof doc.fonts.forEach === 'function') {
    doc.fonts.forEach((face) => {
      if (face && face.status === 'loaded' && face.family) addFontFamilies(face.family);
    });
  }

  return { hasSvg: true, viewBox, naturalSize, elements, edges, defsIds, resolvedFonts: textFonts };
}
