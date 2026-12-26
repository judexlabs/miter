export function buildProbeExpression(options?: { includeStrokeInViewBox?: boolean }): string {
  const includeStroke = Boolean(options?.includeStrokeInViewBox);
  return `(() => {
  const INCLUDE_STROKE = ${JSON.stringify(includeStroke)};
  const SKIP_SUBTREE = new Set([
    'defs', 'clippath', 'mask', 'pattern', 'marker', 'symbol',
    'lineargradient', 'radialgradient', 'filter', 'title', 'desc',
    'metadata', 'style', 'script'
  ]);
  const DEFS_CONTAINERS = new Set([
    'clippath', 'mask', 'pattern', 'marker', 'lineargradient',
    'radialgradient', 'filter', 'symbol'
  ]);
  const SHAPE_TAGS = new Set(['rect', 'circle', 'ellipse', 'polygon', 'path']);
  const GRAPHIC_TAGS = new Set([
    'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
    'path', 'text', 'image', 'use'
  ]);
  const VALID_ROLES = new Set(['bg', 'backdrop', 'decor', 'edge', 'node']);
  const URL_FRAG_RE = /url\\(\\s*['"]?#([^'"\\s)]+)['"]?\\s*\\)/i;

  const svgRoot =
    document.documentElement && document.documentElement.localName === 'svg'
      ? document.documentElement
      : document.querySelector('svg');

  if (!svgRoot) {
    return {
      hasSvg: false, viewBox: null, naturalSize: { width: 1, height: 1 },
      elements: [], edges: [], defsIds: [], resolvedFonts: [],
    };
  }

  let viewBox = null;
  if (svgRoot.hasAttribute('viewBox') && svgRoot.viewBox && svgRoot.viewBox.baseVal) {
    const vb = svgRoot.viewBox.baseVal;
    if (
      Number.isFinite(vb.x) && Number.isFinite(vb.y) &&
      Number.isFinite(vb.width) && Number.isFinite(vb.height) &&
      vb.width > 0 && vb.height > 0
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

  const elementsById = new Map();
  const defsIds = [];
  const seenDefsIds = new Set();
  const collectMetadata = (el, inDefs) => {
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
      hasSvg: true, viewBox, naturalSize,
      elements: [], edges: [], defsIds, resolvedFonts: [],
    };
  }
  const invRootCtm = rootCtm.inverse();

  const parseAlpha = (colorStr) => {
    if (!colorStr) return 1;
    const lower = colorStr.trim().toLowerCase();
    if (lower === 'transparent' || lower === 'none') return 0;
    const match = /^rgba?\\(([^)]+)\\)$/.exec(lower);
    if (!match) return 1;
    const inner = match[1].trim();
    const slashIdx = inner.indexOf('/');
    if (slashIdx !== -1) {
      const aPart = inner.slice(slashIdx + 1).trim();
      const parsed = aPart.endsWith('%') ? parseFloat(aPart) / 100 : parseFloat(aPart);
      return Number.isFinite(parsed) ? parsed : 1;
    }
    const parts = inner.split(',').map((p) => p.trim());
    if (parts.length === 4) {
      const parsed = parseFloat(parts[3]);
      return Number.isFinite(parsed) ? parsed : 1;
    }
    return 1;
  };

  const makeSelector = (el) => {
    const tag = el.localName.toLowerCase();
    const id = (el.getAttribute('id') || '').trim();
    if (id) return tag + '#' + id;
    const cls = (el.getAttribute('class') || '').trim().split(/\\s+/)[0];
    return cls ? tag + '.' + cls : tag;
  };

  const transformPoint = (x, y, matrix) => {
    const pt = svgRoot.createSVGPoint();
    pt.x = x;
    pt.y = y;
    return pt.matrixTransform(matrix);
  };

  const transformBox = (box, matrix) => {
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

  const isNonNone = (val) => {
    const clean = (val || '').trim().toLowerCase();
    return clean !== '' && clean !== 'none';
  };

  const hasClipOrMask = (el, style) =>
    isNonNone(el.getAttribute('clip-path')) || isNonNone(el.getAttribute('mask')) ||
    isNonNone(style.clipPath) || isNonNone(style.mask);

  const checkPatternFill = (el, style) => {
    const m = URL_FRAG_RE.exec(el.getAttribute('fill') || '') || URL_FRAG_RE.exec(style.fill || '');
    const target = m ? elementsById.get(m[1]) : null;
    return Boolean(target && target.localName.toLowerCase() === 'pattern');
  };

  const getStrokeWidth = (style, el) => {
    const cssVal = parseFloat(style.strokeWidth || '');
    if (Number.isFinite(cssVal) && cssVal >= 0) return cssVal;
    const attrVal = parseFloat(el.getAttribute('stroke-width') || '');
    return Number.isFinite(attrVal) && attrVal >= 0 ? attrVal : 1;
  };

  const elements = [];
  const edges = [];
  const textFonts = [];
  const seenFonts = new Set();
  let orderCounter = 0;

  const addFontFamilies = (fontFamilyStr) => {
    if (!fontFamilyStr) return;
    for (const part of fontFamilyStr.split(',')) {
      const cleaned = part.trim().replace(/^['"]|['"]$/g, '');
      if (cleaned && !seenFonts.has(cleaned)) {
        seenFonts.add(cleaned);
        textFonts.push(cleaned);
      }
    }
  };

  const walk = (el, pathArr, parentIgnored, parentRole, parentClipped, parentOpacity) => {
    const tag = el.localName.toLowerCase();
    if (el !== svgRoot && SKIP_SUBTREE.has(tag)) return;
    const style = getComputedStyle(el);
    if (style.display === 'none') return;

    const ignoreAttr = el.getAttribute('data-miter-ignore');
    const ignored = parentIgnored || (ignoreAttr !== null && ignoreAttr.trim().toLowerCase() !== 'false');
    const roleAttr = (el.getAttribute('data-miter-role') || '').trim().toLowerCase();
    const role = el === svgRoot ? undefined : VALID_ROLES.has(roleAttr) ? roleAttr : parentRole;
    const clipped = el === svgRoot ? false : parentClipped || hasClipOrMask(el, style);
    const ownOp = parseFloat(style.opacity || '1');
    const effOp = parentOpacity * (Number.isFinite(ownOp) ? ownOp : 1);
    const order = orderCounter++;
    const hiddenVis = style.visibility === 'hidden' || style.visibility === 'collapse';

    if (el !== svgRoot && !hiddenVis && GRAPHIC_TAGS.has(tag) && typeof el.getBBox === 'function') {
      let localBox = null;
      try { localBox = el.getBBox(); } catch { localBox = null; }
      const elCtm = typeof el.getScreenCTM === 'function' ? el.getScreenCTM() : null;
      if (
        localBox && elCtm &&
        Number.isFinite(localBox.x) && Number.isFinite(localBox.y) &&
        Number.isFinite(localBox.width) && Number.isFinite(localBox.height) &&
        (localBox.width > 0 || localBox.height > 0)
      ) {
        const toViewBox = invRootCtm.multiply(elCtm);
        const bbox = transformBox(localBox, toViewBox);
        const strokeVal = (style.stroke || '').trim().toLowerCase();
        const strokeW = getStrokeWidth(style, el);
        const nonScaling =
          (style.vectorEffect || '').trim().toLowerCase() === 'non-scaling-stroke' ||
          (el.getAttribute('vector-effect') || '').trim().toLowerCase() === 'non-scaling-stroke';
        const viewBoxCheckBox =
          INCLUDE_STROKE && isNonNone(strokeVal) && strokeW > 0 && !nonScaling
            ? transformBox(
                { x: localBox.x - strokeW * 0.5, y: localBox.y - strokeW * 0.5, width: localBox.width + strokeW, height: localBox.height + strokeW },
                toViewBox,
              )
            : bbox;

        const isText = tag === 'text';
        const hasTextContent = isText && (el.textContent || '').trim().length > 0;
        const dAttr = tag === 'path' ? el.getAttribute('d') || '' : '';
        const closedShape = (SHAPE_TAGS.has(tag) && tag !== 'path') || (tag === 'path' && /[Zz]/.test(dAttr));
        const isPatternFill = checkPatternFill(el, style);
        const fillCss = (style.fill || '').trim().toLowerCase();
        const fillAttr = (el.getAttribute('fill') || '').trim().toLowerCase();
        const fillOp = parseFloat(style.fillOpacity || '1');
        const fillAlpha = parseAlpha(fillCss);
        const hasFill =
          fillCss !== 'none' && fillCss !== 'transparent' &&
          fillAttr !== 'none' && fillAttr !== 'transparent' &&
          fillOp > 0 && fillAlpha > 0 && effOp > 0;
        const isInvisible = !hasFill && (!isNonNone(strokeVal) || strokeW === 0);
        const isOpaqueBackdrop =
          closedShape && !ignored && hasFill &&
          (role === 'backdrop' || (tag === 'rect' && !isPatternFill && effOp >= 0.99 && fillOp >= 0.99 && fillAlpha >= 0.99));
        const id = (el.getAttribute('id') || '').trim() || undefined;
        const selector = makeSelector(el);

        elements.push({
          path: pathArr.slice(), order, tag, id, selector, role, ignored, clipped,
          closedShape, isText, hasTextContent, isPatternFill, isInvisible, isOpaqueBackdrop,
          bbox, viewBoxCheckBox,
        });
        if (isText && hasTextContent) addFontFamilies(style.fontFamily);

        if (
          !ignored && role !== 'bg' && role !== 'decor' && role !== 'backdrop' && role !== 'node' &&
          (tag === 'line' || tag === 'polyline' || tag === 'path') &&
          isNonNone(strokeVal) && strokeW > 0 &&
          typeof el.getTotalLength === 'function' && typeof el.getPointAtLength === 'function'
        ) {
          let totalLength = 0;
          try { totalLength = el.getTotalLength(); } catch { totalLength = 0; }
          if (Number.isFinite(totalLength) && totalLength > 0) {
            const hasMarker =
              isNonNone(el.getAttribute('marker-start')) || isNonNone(el.getAttribute('marker-end')) ||
              isNonNone(style.markerStart) || isNonNone(style.markerEnd);
            const isOpenPath = tag === 'path' && (!/[Zz]/.test(dAttr) || fillAttr === 'none' || fillCss === 'none');
            const isCanvasDivider =
              !hasMarker && role !== 'edge' && viewBox !== null &&
              ((bbox.height <= 2 && bbox.width >= viewBox.width * 0.85) ||
                (bbox.width <= 2 && bbox.height >= viewBox.height * 0.85));
            if (role === 'edge' || hasMarker || ((tag === 'line' || tag === 'polyline' || isOpenPath) && totalLength >= 24 && !isCanvasDivider)) {
              const step = Math.min(4, Math.max(1, totalLength / 40));
              const sampleCount = Math.min(500, Math.max(1, Math.ceil(totalLength / step)));
              const points = [];
              for (let i = 0; i <= sampleCount; i += 1) {
                const localPt = el.getPointAtLength(i === sampleCount ? totalLength : (totalLength * i) / sampleCount);
                const viewPt = transformPoint(localPt.x, localPt.y, toViewBox);
                points.push({ x: viewPt.x, y: viewPt.y });
              }
              edges.push({ path: pathArr.slice(), order, selector, bbox, points });
            }
          }
        }
      }
    }

    for (let i = 0; i < el.children.length; i += 1) {
      walk(el.children[i], pathArr.concat(i), ignored, role, clipped, effOp);
    }
  };

  walk(svgRoot, [], false, undefined, false, 1);

  if (textFonts.length === 0) addFontFamilies(getComputedStyle(svgRoot).fontFamily);
  if (document.fonts && typeof document.fonts.forEach === 'function') {
    document.fonts.forEach((face) => {
      if (face && face.status === 'loaded' && face.family) addFontFamilies(face.family);
    });
  }

  return { hasSvg: true, viewBox, naturalSize, elements, edges, defsIds, resolvedFonts: textFonts };
})()`;
}
