import { parseSvg } from '@judexlabs/miter-core/parser';
import type { SvgInput } from '@judexlabs/miter-core/types';
import type { ProbeRect } from './probe-types.js';
import { createBrowserSession } from './session.js';
import type { BrowserSession } from './types.js';

export interface MotionVerifyOptions {
  frames?: number;
  samples?: readonly number[];
  tolerance?: number;
  renderFilmstrip?: boolean;
  tileSize?: number;
  session?: BrowserSession;
  chromePath?: string;
  idleTimeoutMs?: number;
  launchTimeoutMs?: number;
  commandTimeoutMs?: number;
}

export interface MotionFrameSample {
  ratio: number;
  timeMs: number;
  elements: Array<{
    selector: string;
    bbox: ProbeRect;
    overflow: number;
    transform: string;
    opacity: number;
    strokeDashoffset: number;
  }>;
}

export interface MotionVerifyDiagnostic {
  code: 'MTR-MOTION-001' | 'MTR-MOTION-002' | 'MTR-MOTION-003';
  message: string;
  frameRatio?: number;
  timeMs?: number;
  selector?: string;
  bbox?: ProbeRect;
  viewBox?: ProbeRect | null;
  maxOverflow?: number;
}

export interface MotionVerifyReport {
  ok: boolean;
  file: string;
  viewBox: ProbeRect | null;
  animationCount: number;
  totalDurationMs: number;
  frames: MotionFrameSample[];
  diagnostics: MotionVerifyDiagnostic[];
  filmstripPng?: Buffer;
}

interface RawVerifyPayload {
  viewBox: ProbeRect | null;
  animationCount: number;
  totalDurationMs: number;
  frames: MotionFrameSample[];
  changed: boolean;
}

function resolveSampleRatios(options?: MotionVerifyOptions): number[] {
  if (options?.samples && options.samples.length > 0) {
    return options.samples.map((value) => Math.max(0, Math.min(1, value)));
  }
  const count = Math.max(2, Math.round(options?.frames ?? 5));
  const ratios: number[] = [];
  for (let i = 0; i < count; i += 1) {
    ratios.push(Math.round((i / (count - 1)) * 1000) / 1000);
  }
  return ratios;
}

function round2(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function buildMotionProbeScript(ratios: readonly number[]): string {
  const ratiosJson = JSON.stringify(ratios);
  return `(async () => {
    const svg = document.querySelector('svg');
    if (!svg) {
      return { viewBox: null, animationCount: 0, totalDurationMs: 0, frames: [], changed: false };
    }
    const wrapper = document.createElement('div');
    wrapper.className = 'miter-trigger';
    wrapper.setAttribute('data-state', 'active');
    wrapper.style.display = 'inline-block';
    wrapper.style.padding = '24px';
    svg.parentNode.insertBefore(wrapper, svg);
    wrapper.appendChild(svg);
    svg.setAttribute('data-state', 'active');
    svg.style.display = 'block';
    svg.style.overflow = 'visible';
    void svg.getBoundingClientRect();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    const vbAttr = svg.getAttribute('viewBox');
    let viewBox = null;
    if (vbAttr) {
      const nums = vbAttr.trim().split(/[\\s,]+/).map(Number);
      if (nums.length === 4 && nums.every(Number.isFinite) && nums[2] > 0 && nums[3] > 0) {
        viewBox = { x: nums[0], y: nums[1], width: nums[2], height: nums[3] };
      }
    }

    const animations = svg.getAnimations({ subtree: true });
    if (animations.length === 0) {
      return { viewBox, animationCount: 0, totalDurationMs: 0, frames: [], changed: false };
    }

    let totalDurationMs = 0;
    for (const anim of animations) {
      const effect = anim.effect;
      if (!effect) continue;
      const timing = effect.getComputedTiming();
      const delay = Number.isFinite(timing.delay) ? Number(timing.delay) : 0;
      const activeDuration = Number(timing.activeDuration);
      const duration = Number(timing.duration);
      const span = Number.isFinite(activeDuration) && activeDuration > 0
        ? delay + activeDuration
        : (Number.isFinite(duration) && duration > 0 ? delay + duration : 0);
      if (span > totalDurationMs) totalDurationMs = span;
    }
    if (totalDurationMs <= 0) totalDurationMs = 320;

    for (const anim of animations) {
      anim.pause();
    }

    const primitiveSelector = 'path, rect, circle, ellipse, line, polyline, polygon';
    const primitives = Array.from(svg.querySelectorAll(primitiveSelector));
    const observedGroups = Array.from(svg.querySelectorAll('[data-miter-part]'));

    const buildSelector = (el, idx) => {
      const part = el.getAttribute('data-miter-part');
      if (part) return '[data-miter-part="' + part + '"]';
      const id = el.getAttribute('id');
      if (id) return '#' + id;
      return el.tagName.toLowerCase() + ':nth-of-type(' + (idx + 1) + ')';
    };

    const round = (v) => Math.round(v * 100) / 100;
    const toUserRect = (rect, inv) => {
      const corners = [
        new DOMPoint(rect.left, rect.top),
        new DOMPoint(rect.right, rect.top),
        new DOMPoint(rect.right, rect.bottom),
        new DOMPoint(rect.left, rect.bottom),
      ].map((pt) => pt.matrixTransform(inv));
      const xs = corners.map((p) => p.x);
      const ys = corners.map((p) => p.y);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);
      return { x: round(minX), y: round(minY), width: round(maxX - minX), height: round(maxY - minY) };
    };

    const ratios = ${ratiosJson};
    const frames = [];
    const baseline = new Map();
    let changed = false;

    const recordState = (key, transform, opacity, dashOffset, bbox) => {
      const prev = baseline.get(key);
      if (!prev) {
        baseline.set(key, { transform, opacity, dashOffset, bbox });
        return;
      }
      if (prev.transform !== transform) changed = true;
      if (Math.abs(prev.opacity - opacity) > 0.01) changed = true;
      if (Math.abs(prev.dashOffset - dashOffset) > 0.005) changed = true;
      if (bbox && prev.bbox) {
        if (
          Math.abs(prev.bbox.x - bbox.x) > 0.05 ||
          Math.abs(prev.bbox.y - bbox.y) > 0.05 ||
          Math.abs(prev.bbox.width - bbox.width) > 0.05 ||
          Math.abs(prev.bbox.height - bbox.height) > 0.05
        ) {
          changed = true;
        }
      }
    };

    for (const ratio of ratios) {
      const timeMs = ratio * totalDurationMs;
      for (const anim of animations) {
        anim.currentTime = timeMs;
      }
      void svg.getBoundingClientRect();
      const ctm = svg.getScreenCTM();
      const inv = ctm ? ctm.inverse() : null;
      const elements = [];

      primitives.forEach((el, idx) => {
        const style = getComputedStyle(el);
        const transform = style.transform || 'none';
        const opacity = Number.parseFloat(style.opacity || '1');
        const strokeDashoffset = Number.parseFloat(style.strokeDashoffset || '0') || 0;
        const rect = el.getBoundingClientRect();
        const bbox = inv
          ? toUserRect(rect, inv)
          : { x: round(rect.left), y: round(rect.top), width: round(rect.width), height: round(rect.height) };

        let overflow = 0;
        if (viewBox) {
          const left = viewBox.x - bbox.x;
          const top = viewBox.y - bbox.y;
          const right = bbox.x + bbox.width - (viewBox.x + viewBox.width);
          const bottom = bbox.y + bbox.height - (viewBox.y + viewBox.height);
          overflow = round(Math.max(0, left, top, right, bottom));
        }

        const selector = buildSelector(el, idx);
        elements.push({ selector, bbox, overflow, transform, opacity, strokeDashoffset });
        recordState('p:' + idx, transform, opacity, strokeDashoffset, bbox);
      });

      observedGroups.forEach((el, idx) => {
        const style = getComputedStyle(el);
        const transform = style.transform || 'none';
        const opacity = Number.parseFloat(style.opacity || '1');
        const strokeDashoffset = Number.parseFloat(style.strokeDashoffset || '0') || 0;
        recordState('g:' + idx, transform, opacity, strokeDashoffset, null);
      });

      frames.push({ ratio, timeMs: round(timeMs), elements });
    }

    return { viewBox, animationCount: animations.length, totalDurationMs: round(totalDurationMs), frames, changed };
  })()`;
}

function buildFilmstripScript(
  svgSource: string,
  ratios: readonly number[],
  totalDurationMs: number,
  tileSize: number,
): string {
  const payload = JSON.stringify({ svgSource, ratios, totalDurationMs, tileSize });
  return `(async () => {
    const { svgSource, ratios, totalDurationMs, tileSize } = ${payload};
    const gap = 12;
    const pad = 16;
    const captionHeight = 24;
    const totalWidth = pad * 2 + ratios.length * tileSize + Math.max(0, ratios.length - 1) * gap;
    const totalHeight = pad * 2 + tileSize + captionHeight;

    document.body.innerHTML = '';
    document.body.style.margin = '0';
    document.body.style.padding = pad + 'px';
    document.body.style.background = '#f7f7f7';
    document.body.style.color = '#171717';
    document.body.style.fontFamily = 'ui-monospace, SFMono-Regular, Menlo, monospace';
    document.body.style.boxSizing = 'border-box';

    const grid = document.createElement('div');
    grid.style.display = 'grid';
    grid.style.gridTemplateColumns = 'repeat(' + ratios.length + ', ' + tileSize + 'px)';
    grid.style.gap = gap + 'px';
    document.body.appendChild(grid);

    const tiles = ratios.map((ratio) => {
      const card = document.createElement('div');
      card.style.display = 'flex';
      card.style.flexDirection = 'column';
      card.style.alignItems = 'center';

      const stage = document.createElement('div');
      stage.className = 'miter-trigger';
      stage.setAttribute('data-state', 'active');
      stage.style.width = tileSize + 'px';
      stage.style.height = tileSize + 'px';
      stage.style.display = 'flex';
      stage.style.alignItems = 'center';
      stage.style.justifyContent = 'center';
      stage.style.background = '#ffffff';
      stage.style.border = '1px solid #d4d4d4';
      stage.style.borderRadius = '8px';
      stage.style.boxSizing = 'border-box';
      stage.style.position = 'relative';
      stage.innerHTML = svgSource;

      const svg = stage.querySelector('svg');
      if (svg) {
        const innerSize = Math.round(tileSize * 0.6);
        svg.setAttribute('data-state', 'active');
        svg.style.width = innerSize + 'px';
        svg.style.height = innerSize + 'px';
        svg.style.display = 'block';
        svg.style.overflow = 'visible';
        svg.style.outline = '1px dashed #a3a3a3';
      }

      const caption = document.createElement('div');
      const timeMs = Math.round(ratio * totalDurationMs);
      caption.textContent = Math.round(ratio * 100) + '% · ' + timeMs + 'ms';
      caption.style.height = captionHeight + 'px';
      caption.style.lineHeight = captionHeight + 'px';
      caption.style.fontSize = '11px';
      caption.style.color = '#525252';
      caption.style.whiteSpace = 'nowrap';

      card.appendChild(stage);
      card.appendChild(caption);
      grid.appendChild(card);
      return { ratio, svg };
    });

    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    for (const tile of tiles) {
      if (!tile.svg) continue;
      const animations = tile.svg.getAnimations({ subtree: true });
      const timeMs = tile.ratio * totalDurationMs;
      for (const anim of animations) {
        anim.pause();
        anim.currentTime = timeMs;
      }
      void tile.svg.getBoundingClientRect();
    }

    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return { width: totalWidth, height: totalHeight };
  })()`;
}

export async function verifyMotionSvg(
  input: SvgInput,
  options?: MotionVerifyOptions,
): Promise<MotionVerifyReport> {
  const parsed = parseSvg(input.source, input.file);
  if (!parsed.ok) {
    throw new Error(`${parsed.fatal.code}: ${parsed.fatal.message} (${parsed.fatal.file})`);
  }

  const ratios = resolveSampleRatios(options);
  const tolerance = options?.tolerance ?? 1;
  const tileSize = Math.max(64, Math.round(options?.tileSize ?? 128));
  const externalSession = options?.session;
  const session =
    externalSession ??
    (await createBrowserSession({
      chromePath: options?.chromePath,
      idleTimeoutMs: options?.idleTimeoutMs,
      launchTimeoutMs: options?.launchTimeoutMs,
      commandTimeoutMs: options?.commandTimeoutMs,
    }));

  try {
    await session.loadSvg(parsed.source, 'web');
    const raw = await session.evaluate<RawVerifyPayload>(buildMotionProbeScript(ratios));
    const diagnostics: MotionVerifyDiagnostic[] = [];

    if (raw.animationCount === 0) {
      diagnostics.push({
        code: 'MTR-MOTION-001',
        message: `No active CSS animations found on "${parsed.file}".`,
      });
    } else {
      for (const frame of raw.frames) {
        for (const el of frame.elements) {
          if (el.overflow > tolerance) {
            diagnostics.push({
              code: 'MTR-MOTION-002',
              message: `Element "${el.selector}" extends ${round2(el.overflow)} user units outside viewBox at frame ${Math.round(frame.ratio * 100)}% (${frame.timeMs}ms).`,
              frameRatio: frame.ratio,
              timeMs: frame.timeMs,
              selector: el.selector,
              bbox: el.bbox,
              viewBox: raw.viewBox,
              maxOverflow: el.overflow,
            });
          }
        }
      }

      if (!raw.changed) {
        diagnostics.push({
          code: 'MTR-MOTION-003',
          message: `Animation on "${parsed.file}" produced no measurable visual change across sampled frames.`,
        });
      }
    }

    let filmstripPng: Buffer | undefined;
    if (options?.renderFilmstrip) {
      const duration = raw.totalDurationMs > 0 ? raw.totalDurationMs : 320;
      const dims = await session.evaluate<{ width: number; height: number }>(
        buildFilmstripScript(parsed.source, ratios, duration, tileSize),
      );
      filmstripPng = await session.capturePng(dims.width, dims.height);
    }

    return {
      ok: diagnostics.length === 0,
      file: parsed.file,
      viewBox: raw.viewBox,
      animationCount: raw.animationCount,
      totalDurationMs: raw.totalDurationMs,
      frames: raw.frames,
      diagnostics,
      ...(filmstripPng ? { filmstripPng } : {}),
    };
  } finally {
    if (!externalSession) {
      await session.close();
    }
  }
}
