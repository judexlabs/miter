import { compileEasingToCss } from './easing.js';
import { fingerprintSvg, sha256Hex } from './fingerprint.js';
import { getPresetRecipe } from './presets.js';
import {
  applyStringEdits,
  GEOMETRIC_ATTRS,
  normalizeGeometricValue,
  scanSvg,
} from './svg-scanner.js';
import type { ScannedTag, StringEdit } from './svg-types.js';
import type {
  AnimateIconNodeOptions,
  AnimateSvgOptions,
  AnimateSvgResult,
  BoundPart,
  IconNodeTuple,
  MotionKeyframe,
  MotionRecipe,
  MotionTrack,
  MotionTrigger,
  PresetName,
  TransformOrigin,
} from './types.js';
import { validateRecipe } from './validate.js';

const SCOPE_ATTR_RE = /^m-[0-9a-f]{6}$/;
const METADATA_WRAP_EXCLUDE = new Set(['style', 'title', 'desc', 'defs', 'metadata']);

const ORIGIN_KEYWORD_CSS: Readonly<Record<string, string>> = {
  center: 'center',
  top: '50% 0%',
  bottom: '50% 100%',
  left: '0% 50%',
  right: '100% 50%',
  'top-left': '0% 0%',
  'top-right': '100% 0%',
  'bottom-left': '0% 100%',
  'bottom-right': '100% 100%',
};

function round3(value: number): number {
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function escapeXmlAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function formatOriginCss(origin: TransformOrigin | undefined): string {
  if (!origin) return 'center';
  if (typeof origin === 'string') return ORIGIN_KEYWORD_CSS[origin] ?? 'center';
  if ('space' in origin && origin.space === 'viewBox') {
    return `${round3(origin.x)}px ${round3(origin.y)}px`;
  }
  return `${round3(origin.x * 100)}% ${round3(origin.y * 100)}%`;
}

function trackHasTransform(track: MotionTrack): boolean {
  return track.keyframes.some(
    (kf) =>
      kf.rotate !== undefined ||
      kf.translateX !== undefined ||
      kf.translateY !== undefined ||
      kf.scale !== undefined ||
      kf.scaleX !== undefined ||
      kf.scaleY !== undefined ||
      kf.skewX !== undefined ||
      kf.skewY !== undefined,
  );
}

function trackHasDraw(track: MotionTrack): boolean {
  return track.keyframes.some((kf) => kf.draw !== undefined);
}

function formatTransformValue(kf: MotionKeyframe): string | null {
  const fns: string[] = [];
  if (kf.translateX !== undefined || kf.translateY !== undefined) {
    fns.push(`translate(${round3(kf.translateX ?? 0)}px, ${round3(kf.translateY ?? 0)}px)`);
  }
  if (kf.rotate !== undefined) {
    fns.push(`rotate(${round3(kf.rotate)}deg)`);
  }
  if (kf.scale !== undefined) {
    fns.push(`scale(${round3(kf.scale)})`);
  } else {
    if (kf.scaleX !== undefined) fns.push(`scaleX(${round3(kf.scaleX)})`);
    if (kf.scaleY !== undefined) fns.push(`scaleY(${round3(kf.scaleY)})`);
  }
  if (kf.skewX !== undefined) fns.push(`skewX(${round3(kf.skewX)}deg)`);
  if (kf.skewY !== undefined) fns.push(`skewY(${round3(kf.skewY)}deg)`);
  return fns.length > 0 ? fns.join(' ') : null;
}

function buildKeyframesCss(name: string, track: MotionTrack): string {
  const lines: string[] = [];
  for (const kf of track.keyframes) {
    const decls: string[] = [];
    const transform = formatTransformValue(kf);
    if (transform) {
      decls.push(`transform: ${transform};`);
    }
    if (kf.opacity !== undefined) {
      decls.push(`opacity: ${round3(kf.opacity)};`);
    }
    if (kf.draw !== undefined) {
      decls.push(`stroke-dashoffset: ${round3(1 - kf.draw)};`);
    }
    if (kf.ease !== undefined) {
      decls.push(`animation-timing-function: ${compileEasingToCss(kf.ease).timingFunction};`);
    }
    if (decls.length > 0) {
      lines.push(`    ${round3(kf.at * 100)}% { ${decls.join(' ')} }`);
    }
  }
  return `  @keyframes ${name} {\n${lines.join('\n')}\n  }`;
}

function buildTriggerSelectors(
  scopeId: string,
  part: string,
  trigger: MotionTrigger,
  parentTriggerSelector: string | false,
): string[] {
  const target = `[data-miter-part="${part}"]`;
  const root = `svg[data-miter-scope="${scopeId}"]`;

  if (trigger === 'mount') {
    return [`${root} ${target}`];
  }
  if (trigger === 'ambient') {
    return [`${root}[data-motion="ambient"] ${target}`];
  }
  if (trigger === 'active') {
    const selectors = [
      `${root}[data-state="active"] ${target}`,
      `${root}[aria-pressed="true"] ${target}`,
    ];
    if (parentTriggerSelector !== false) {
      selectors.push(`${parentTriggerSelector}[data-state="active"] ${root} ${target}`);
    }
    return selectors;
  }

  const selectors = [
    `${root}:hover ${target}`,
    `${root}:focus-visible ${target}`,
    `${root}[data-state="active"] ${target}`,
  ];
  if (parentTriggerSelector !== false) {
    selectors.push(
      `${parentTriggerSelector}:hover ${root} ${target}`,
      `${parentTriggerSelector}:focus-visible ${root} ${target}`,
      `${parentTriggerSelector}[data-state="active"] ${root} ${target}`,
    );
  }
  return selectors;
}

function upsertAttrEdit(tag: ScannedTag, name: string, value: string): StringEdit {
  const escaped = escapeXmlAttr(value);
  const existing = tag.attrs.find((attr) => attr.name === name);
  if (existing) {
    return {
      start: existing.valueStart,
      end: existing.valueEnd,
      replacement: escaped,
    };
  }
  const insertPos = tag.selfClosing ? tag.openEnd - 2 : tag.openEnd - 1;
  return {
    start: insertPos,
    end: insertPos,
    replacement: ` ${name}="${escaped}"`,
  };
}

function removeAttrEdit(source: string, tag: ScannedTag, name: string): StringEdit | null {
  const existing = tag.attrs.find((attr) => attr.name === name);
  if (!existing) return null;
  let start = existing.start;
  while (start > tag.openStart && /\s/.test(source[start - 1] ?? '')) {
    start -= 1;
  }
  return { start, end: existing.end, replacement: '' };
}

function resolveRecipe(input: PresetName | MotionRecipe | undefined): MotionRecipe {
  if (input === undefined) return getPresetRecipe('pop');
  if (typeof input === 'string') return getPresetRecipe(input);
  const validation = validateRecipe(input);
  if (!validation.ok) {
    throw new Error(`Invalid MotionRecipe: ${validation.errors.join(' ')}`);
  }
  return validation.recipe;
}

function computeScopeId(
  fingerprint: string,
  recipe: MotionRecipe,
  trigger: MotionTrigger,
  override?: string,
): string {
  if (override !== undefined) {
    if (!SCOPE_ATTR_RE.test(override)) {
      throw new Error(`Invalid scopeId "${override}". Expected format "m-<6hex>".`);
    }
    return override;
  }
  const hex = sha256Hex(`${fingerprint}|${JSON.stringify(recipe)}|${trigger}`).slice(0, 6);
  return `m-${hex}`;
}

interface ResolvedTrackBinding {
  readonly part: string;
  readonly track: MotionTrack;
  readonly delayMs: number;
  readonly elementIndices: readonly number[];
  readonly elements: readonly ScannedTag[];
  readonly isRootGroup: boolean;
}

function resolveTrackBindings(
  recipe: MotionRecipe,
  primitives: readonly ScannedTag[],
): ResolvedTrackBinding[] {
  const bindings: ResolvedTrackBinding[] = [];

  for (const track of recipe.tracks) {
    const baseDelay = track.delayMs ?? 0;
    const { target } = track;

    if (target.kind === 'root') {
      bindings.push({
        part: 'root',
        track,
        delayMs: baseDelay,
        elementIndices: primitives.map((_, idx) => idx),
        elements: [],
        isRootGroup: true,
      });
      continue;
    }

    if (target.kind === 'index') {
      const el = primitives[target.index];
      if (!el) {
        throw new Error(
          `Track "${track.part}" targets primitive index ${target.index}, but SVG only has ${primitives.length} primitive(s).`,
        );
      }
      if (target.tag !== undefined && el.tag !== target.tag) {
        throw new Error(
          `Track "${track.part}" expects <${target.tag}> at index ${target.index}, found <${el.tag}>.`,
        );
      }
      bindings.push({
        part: track.part,
        track,
        delayMs: baseDelay,
        elementIndices: [target.index],
        elements: [el],
        isRootGroup: false,
      });
      continue;
    }

    if (target.kind === 'part') {
      const matched: ScannedTag[] = [];
      const indices: number[] = [];
      primitives.forEach((el, idx) => {
        if (el.attrMap['data-miter-part'] === target.name) {
          matched.push(el);
          indices.push(idx);
        }
      });
      if (matched.length === 0) {
        throw new Error(
          `Track "${track.part}" targets named part "${target.name}", but no matching data-miter-part="${target.name}" element was found.`,
        );
      }
      bindings.push({
        part: target.name,
        track,
        delayMs: baseDelay,
        elementIndices: indices,
        elements: matched,
        isRootGroup: false,
      });
      continue;
    }

    const staggerMs = target.staggerMs ?? 0;
    primitives.forEach((el, idx) => {
      bindings.push({
        part: `${track.part}-${idx}`,
        track,
        delayMs: baseDelay + idx * staggerMs,
        elementIndices: [idx],
        elements: [el],
        isRootGroup: false,
      });
    });
  }

  return bindings;
}

function isValidExistingA11y(root: ScannedTag, hasTitleElement: boolean): boolean {
  const ariaHidden = root.attrMap['aria-hidden']?.trim().toLowerCase();
  const focusable = root.attrMap['focusable']?.trim().toLowerCase();
  if (ariaHidden === 'true' && focusable === 'false') {
    return true;
  }
  const role = root.attrMap['role']?.trim().toLowerCase();
  const ariaLabel = root.attrMap['aria-label']?.trim() ?? '';
  const ariaLabelledBy = root.attrMap['aria-labelledby']?.trim() ?? '';
  return role === 'img' && (ariaLabel.length > 0 || ariaLabelledBy.length > 0 || hasTitleElement);
}

function renderStyleBlock(
  scopeId: string,
  recipe: MotionRecipe,
  trigger: MotionTrigger,
  parentTriggerSelector: string | false,
  bindings: readonly ResolvedTrackBinding[],
): string {
  const baseRules: string[] = [];
  const keyframesBlocks: string[] = [];
  const animRules: string[] = [];
  const reducedRules: string[] = [];

  bindings.forEach((binding, bindingIdx) => {
    const { track, part, delayMs } = binding;
    const tb = track.transformBox ?? 'fill-box';
    const originCss = formatOriginCss(track.origin);
    const hasTransform = trackHasTransform(track);
    const hasDraw = trackHasDraw(track);
    const baseSel = `svg[data-miter-scope="${scopeId}"] [data-miter-part="${part}"]`;

    const baseDecls: string[] = [];
    if (hasTransform) {
      baseDecls.push(`transform-box: ${tb};`);
      baseDecls.push(`transform-origin: ${originCss};`);
    }
    if (hasDraw) {
      baseDecls.push('stroke-dasharray: 1;');
      baseDecls.push('stroke-dashoffset: 0;');
    }
    if (baseDecls.length > 0) {
      baseRules.push(`  ${baseSel} { ${baseDecls.join(' ')} }`);
    }

    const easingInput = track.ease ?? recipe.ease ?? 'tactile';
    const compiledEase = compileEasingToCss(easingInput);
    const durationMs =
      track.durationMs ??
      (recipe.durationMs > 0 ? recipe.durationMs : (compiledEase.settlingDurationMs ?? 320));
    const iterations =
      track.iterations ?? recipe.iterations ?? (trigger === 'ambient' ? 'infinite' : 1);
    const fillMode = track.fillMode ?? (trigger === 'ambient' ? 'none' : 'both');

    const kfName = `${scopeId}-${part}-${bindingIdx}`;
    keyframesBlocks.push(buildKeyframesCss(kfName, track));

    const triggerSelectors = buildTriggerSelectors(scopeId, part, trigger, parentTriggerSelector);
    const animDecl = `animation: ${kfName} ${Math.round(durationMs)}ms ${compiledEase.timingFunction} ${Math.round(delayMs)}ms ${iterations} ${fillMode};`;
    const animDecls = hasTransform ? [`transform-box: ${tb};`, animDecl] : [animDecl];
    animRules.push(`  ${triggerSelectors.join(',\n  ')} {\n    ${animDecls.join('\n    ')}\n  }`);

    const rmSelectors = [baseSel, ...triggerSelectors.filter((sel) => sel !== baseSel)];
    const rmDecls = ['animation: none;', 'transition: none;'];
    if (hasDraw) {
      rmDecls.push('stroke-dashoffset: 0;');
    }
    reducedRules.push(`    ${rmSelectors.join(',\n    ')} {\n      ${rmDecls.join(' ')}\n    }`);
  });

  const sections = [...baseRules, ...keyframesBlocks, ...animRules];
  if (reducedRules.length > 0) {
    sections.push(`  @media (prefers-reduced-motion: reduce) {\n${reducedRules.join('\n')}\n  }`);
  }
  return `<style data-miter-motion="">\n${sections.join('\n')}\n</style>`;
}

export function animateSvg(
  svg: string,
  input?: PresetName | MotionRecipe,
  options: AnimateSvgOptions = {},
): AnimateSvgResult {
  const recipe = resolveRecipe(input);
  const trigger: MotionTrigger = options.trigger ?? recipe.trigger ?? 'hover';
  if (trigger === 'mount' && (recipe.iterations === 'infinite' || (recipe.iterations ?? 1) > 3)) {
    throw new Error('Mount trigger does not allow infinite or >3 iterations.');
  }
  const parentTriggerSelector = options.parentTriggerSelector ?? '.miter-trigger';

  const scanned = scanSvg(svg);
  const fingerprint = fingerprintSvg(svg);
  const scopeId = computeScopeId(fingerprint, recipe, trigger, options.scopeId);
  const bindings = resolveTrackBindings(recipe, scanned.primitives);
  const edits: StringEdit[] = [];
  const hasExplicitPartTarget = recipe.tracks.some((track) => track.target.kind === 'part');
  const shouldClearOldParts = 'data-miter-scope' in scanned.root.attrMap && !hasExplicitPartTarget;

  for (const styleBlock of scanned.miterStyleBlocks) {
    let start = styleBlock.start;
    while (start > scanned.root.openEnd && /[ \t]/.test(svg[start - 1] ?? '')) {
      start -= 1;
    }
    let end = styleBlock.end;
    if (svg[end] === '\n') end += 1;
    edits.push({ start, end, replacement: '' });
  }

  edits.push(upsertAttrEdit(scanned.root, 'data-miter-scope', scopeId));
  if (trigger === 'ambient') {
    edits.push(upsertAttrEdit(scanned.root, 'data-motion', 'ambient'));
  } else if ('data-motion' in scanned.root.attrMap) {
    const removal = removeAttrEdit(svg, scanned.root, 'data-motion');
    if (removal) edits.push(removal);
  }

  const a11y = options.a11y ?? { mode: 'decorative' };
  if (a11y.mode === 'decorative') {
    if (!isValidExistingA11y(scanned.root, scanned.hasTitleElement)) {
      edits.push(upsertAttrEdit(scanned.root, 'aria-hidden', 'true'));
      edits.push(upsertAttrEdit(scanned.root, 'focusable', 'false'));
    }
  } else if (a11y.mode === 'informative') {
    edits.push(upsertAttrEdit(scanned.root, 'role', 'img'));
    edits.push(upsertAttrEdit(scanned.root, 'aria-label', a11y.label));
    const removeHidden = removeAttrEdit(svg, scanned.root, 'aria-hidden');
    if (removeHidden) edits.push(removeHidden);
  }

  const stampedPartsByElement = new Map<ScannedTag, string>();
  const drawElements = new Set<ScannedTag>();
  for (const binding of bindings) {
    if (binding.isRootGroup) continue;
    for (const el of binding.elements) {
      stampedPartsByElement.set(el, binding.part);
      if (trackHasDraw(binding.track)) {
        drawElements.add(el);
      }
    }
  }

  for (const el of scanned.primitives) {
    const assignedPart = stampedPartsByElement.get(el);
    if (assignedPart !== undefined) {
      edits.push(upsertAttrEdit(el, 'data-miter-part', assignedPart));
    } else if (shouldClearOldParts && 'data-miter-part' in el.attrMap) {
      const removal = removeAttrEdit(svg, el, 'data-miter-part');
      if (removal) edits.push(removal);
    }
    if (drawElements.has(el)) {
      edits.push(upsertAttrEdit(el, 'pathLength', '1'));
    }
    if (options.normalizePrecision) {
      for (const attr of el.attrs) {
        if (!GEOMETRIC_ATTRS.has(attr.name)) continue;
        const normalized = normalizeGeometricValue(attr.value);
        if (normalized !== attr.value) {
          edits.push({
            start: attr.valueStart,
            end: attr.valueEnd,
            replacement: normalized,
          });
        }
      }
    }
  }

  if (options.normalizePrecision) {
    for (const attr of scanned.root.attrs) {
      if (!GEOMETRIC_ATTRS.has(attr.name)) continue;
      const normalized = normalizeGeometricValue(attr.value);
      if (normalized !== attr.value) {
        edits.push({
          start: attr.valueStart,
          end: attr.valueEnd,
          replacement: normalized,
        });
      }
    }
  }

  const styleMarkup = renderStyleBlock(scopeId, recipe, trigger, parentTriggerSelector, bindings);
  const needsRootWrap =
    bindings.some((binding) => binding.isRootGroup) && scanned.existingRootGroup === null;

  if (needsRootWrap && !scanned.root.selfClosing) {
    const visualChildren = scanned.directChildren.filter(
      (child) => !METADATA_WRAP_EXCLUDE.has(child.tag),
    );
    const firstVisual = visualChildren[0];
    const lastVisual = visualChildren[visualChildren.length - 1];
    if (firstVisual && lastVisual) {
      edits.push({
        start: scanned.root.openEnd,
        end: scanned.root.openEnd,
        replacement: `\n${styleMarkup}`,
      });
      edits.push({
        start: firstVisual.openStart,
        end: firstVisual.openStart,
        replacement: '<g data-miter-part="root">',
      });
      edits.push({
        start: lastVisual.closeEnd,
        end: lastVisual.closeEnd,
        replacement: '</g>',
      });
    } else {
      edits.push({
        start: scanned.root.openEnd,
        end: scanned.root.openEnd,
        replacement: `\n${styleMarkup}\n<g data-miter-part="root">`,
      });
      edits.push({
        start: scanned.root.closeStart,
        end: scanned.root.closeStart,
        replacement: '</g>',
      });
    }
  } else if (!scanned.root.selfClosing) {
    edits.push({
      start: scanned.root.openEnd,
      end: scanned.root.openEnd,
      replacement: `\n${styleMarkup}`,
    });
  }

  const compiledSvg = applyStringEdits(svg, edits);
  const boundParts: BoundPart[] = bindings.map((binding) => ({
    part: binding.part,
    elementIndices: binding.elementIndices,
  }));

  return {
    svg: compiledSvg,
    scopeId,
    recipe: { ...recipe, trigger },
    fingerprint,
    boundParts,
  };
}

export function animateIconNode(
  nodes: readonly IconNodeTuple[],
  input?: PresetName | MotionRecipe,
  options: AnimateIconNodeOptions = {},
): AnimateSvgResult {
  const size = options.size ?? 24;
  const viewBox = options.viewBox ?? '0 0 24 24';
  const strokeWidth = options.strokeWidth ?? 2;
  const classAttr = options.className ? ` class="${escapeXmlAttr(options.className)}"` : '';
  const body = nodes
    .map(([tag, attrs]) => {
      const renderedAttrs = Object.entries(attrs)
        .map(([key, value]) => `${key}="${escapeXmlAttr(String(value))}"`)
        .join(' ');
      return renderedAttrs.length > 0 ? `  <${tag} ${renderedAttrs} />` : `  <${tag} />`;
    })
    .join('\n');

  const rawSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${escapeXmlAttr(viewBox)}" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${classAttr}>\n${body}\n</svg>`;
  return animateSvg(rawSvg, input, options);
}
