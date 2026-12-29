<script setup lang="ts">
import type { Diagnostic } from '@judexlabs/miter-core/diagnostics';
import type { AnalyzedProbe } from '@judexlabs/miter-renderer/browser';
import { Grid2x2Check, Moon, Pause, Play, RotateCcw, Sun } from 'lucide-vue-next';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { PlaygroundDictionary } from '@/i18n/dictionaries/playground';
import {
  type PlaygroundRenderedResult,
  type PlaygroundStaticResult,
  runPlaygroundRendered,
} from '@/lib/playground-engine';
import { buildSandboxSrcDoc } from '@/lib/playground-sandbox';

type ZoomLevel = 'fit' | '100' | '150';

interface MeasuredOverlayBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

const ZOOM_LEVELS: readonly ZoomLevel[] = ['fit', '100', '150'];

const props = defineProps<{
  dict: PlaygroundDictionary;
  source: string;
  staticResult: PlaygroundStaticResult;
  renderedResult: PlaygroundRenderedResult;
  selectedDiagnostic: Diagnostic | null;
}>();

const emit = defineEmits<{
  renderedUpdate: [result: PlaygroundRenderedResult];
}>();

const iframeRef = ref<HTMLIFrameElement | null>(null);
const stageTheme = ref<'light' | 'dark'>('light');
const overlayEnabled = ref(false);
const reducedMotion = ref(false);
const replayNonce = ref(0);
const zoom = ref<ZoomLevel>('fit');
const svgFrameRect = ref<MeasuredOverlayBox | null>(null);

let resizeObserver: ResizeObserver | null = null;
let rafId = 0;

function measureRenderedViewBoxRect(
  svgEl: SVGSVGElement,
  viewBox: AnalyzedProbe['viewBox'],
): MeasuredOverlayBox | null {
  const rect = svgEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const par = (svgEl.getAttribute('preserveAspectRatio') ?? '').trim().toLowerCase();
  if (!viewBox || viewBox.width <= 0 || viewBox.height <= 0 || par.startsWith('none')) {
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  }
  const scale = Math.min(rect.width / viewBox.width, rect.height / viewBox.height);
  const renderedWidth = viewBox.width * scale;
  const renderedHeight = viewBox.height * scale;
  return {
    left: rect.left + (rect.width - renderedWidth) / 2,
    top: rect.top + (rect.height - renderedHeight) / 2,
    width: renderedWidth,
    height: renderedHeight,
  };
}

const srcDoc = computed(() =>
  buildSandboxSrcDoc({
    svg: props.source,
    mountMode: props.staticResult.mountMode,
    theme: stageTheme.value,
    reducedMotion: reducedMotion.value,
    replayNonce: replayNonce.value,
    fitMode: zoom.value === 'fit',
    profile: props.staticResult.profile,
    zoomPercent: zoom.value === '150' ? 150 : 100,
  }),
);

function runProbeFromIframe(): void {
  const iframe = iframeRef.value;
  if (!iframe) return;
  let doc: Document | null = null;
  try {
    doc = iframe.contentDocument;
  } catch {
    doc = null;
  }
  if (!doc) return;
  const result = runPlaygroundRendered(doc, props.staticResult);
  emit('renderedUpdate', result);
  const svgEl = doc.querySelector('svg');
  svgFrameRect.value = svgEl
    ? measureRenderedViewBoxRect(svgEl, result.probe?.viewBox ?? null)
    : null;
}

function handleIframeLoad(): void {
  const iframe = iframeRef.value;
  if (!iframe) return;
  let doc: Document | null = null;
  try {
    doc = iframe.contentDocument;
  } catch {
    doc = null;
  }
  if (doc?.fonts?.ready) {
    void doc.fonts.ready.then(
      () => {
        runProbeFromIframe();
      },
      () => {
        runProbeFromIframe();
      },
    );
    return;
  }
  runProbeFromIframe();
}

function scheduleProbe(): void {
  if (typeof requestAnimationFrame !== 'function') {
    runProbeFromIframe();
    return;
  }
  if (rafId !== 0 && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(rafId);
  }
  rafId = requestAnimationFrame(() => {
    rafId = 0;
    runProbeFromIframe();
  });
}

onMounted(() => {
  window.addEventListener('resize', scheduleProbe);
  if (iframeRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(scheduleProbe);
    resizeObserver.observe(iframeRef.value);
  }
  scheduleProbe();
});

watch(zoom, () => {
  scheduleProbe();
});

// WHY: Switching between diagram and illustration leaves srcDoc unchanged, so @load never fires.
watch(
  () => props.staticResult,
  () => {
    scheduleProbe();
  },
);

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', scheduleProbe);
  }
  resizeObserver?.disconnect();
  resizeObserver = null;
  if (rafId !== 0 && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
});

const probe = computed<AnalyzedProbe | null>(() => props.renderedResult.probe);
const viewBox = computed(() => probe.value?.viewBox ?? null);
const selectedSelector = computed(() => props.selectedDiagnostic?.location.selector ?? null);

const issueSelectors = computed(
  () =>
    new Set(
      props.renderedResult.diagnostics
        .map((d) => d.location.selector)
        .filter((sel): sel is string => Boolean(sel)),
    ),
);

const visibleElements = computed(
  () =>
    probe.value?.elements.filter((el) => !el.ignored && el.bbox.width > 0 && el.bbox.height > 0) ??
    [],
);

const hasOverlayContent = computed(
  () =>
    overlayEnabled.value &&
    viewBox.value !== null &&
    svgFrameRect.value !== null &&
    (visibleElements.value.length > 0 || (probe.value?.edgeCrossings.length ?? 0) > 0),
);

const iframeStyle = computed(() => {
  if (zoom.value === 'fit') {
    return { width: '100%', height: '340px' };
  }
  const scaleFactor = zoom.value === '150' ? 1.5 : 1;
  return {
    width: `${Math.max(480, Math.round((viewBox.value?.width ?? 640) * scaleFactor + 48))}px`,
    height: `${Math.max(300, Math.round((viewBox.value?.height ?? 360) * scaleFactor + 48))}px`,
  };
});
</script>

<template>
  <div class="overflow-hidden rounded-xl border border-solid border-border bg-card">
    <div
      class="flex flex-wrap items-center justify-between gap-2 border-b border-solid border-border bg-muted/30 px-3 py-2"
    >
      <div class="flex flex-wrap items-center gap-1.5">
        <div
          class="inline-flex items-center rounded-md border border-solid border-border bg-background p-0.5"
        >
          <button
            type="button"
            :aria-pressed="stageTheme === 'light' ? 'true' : 'false'"
            :class="[
              'inline-flex h-6 cursor-pointer items-center gap-1 rounded px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              stageTheme === 'light'
                ? 'bg-secondary text-secondary-foreground'
                : 'bg-transparent text-muted-foreground hover:text-foreground',
            ]"
            @click="stageTheme = 'light'"
          >
            <Sun class="size-3" aria-hidden="true" />
            <span>{{ dict.stage.light }}</span>
          </button>
          <button
            type="button"
            :aria-pressed="stageTheme === 'dark' ? 'true' : 'false'"
            :class="[
              'inline-flex h-6 cursor-pointer items-center gap-1 rounded px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              stageTheme === 'dark'
                ? 'bg-secondary text-secondary-foreground'
                : 'bg-transparent text-muted-foreground hover:text-foreground',
            ]"
            @click="stageTheme = 'dark'"
          >
            <Moon class="size-3" aria-hidden="true" />
            <span>{{ dict.stage.dark }}</span>
          </button>
        </div>

        <button
          type="button"
          :aria-pressed="overlayEnabled ? 'true' : 'false'"
          :class="[
            'inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-solid px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            overlayEnabled
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-background text-foreground hover:bg-muted',
          ]"
          @click="overlayEnabled = !overlayEnabled"
        >
          <Grid2x2Check class="size-3" aria-hidden="true" />
          <span>{{ dict.stage.overlay }}</span>
        </button>

        <button
          type="button"
          :aria-pressed="reducedMotion ? 'true' : 'false'"
          :class="[
            'inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-solid px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            reducedMotion
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-background text-foreground hover:bg-muted',
          ]"
          @click="reducedMotion = !reducedMotion"
        >
          <Play v-if="reducedMotion" class="size-3" aria-hidden="true" />
          <Pause v-else class="size-3" aria-hidden="true" />
          <span>{{ dict.stage.reducedMotion }}</span>
        </button>

        <button
          type="button"
          class="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-solid border-border bg-background px-2 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          @click="replayNonce += 1"
        >
          <RotateCcw class="size-3" aria-hidden="true" />
          <span>{{ dict.stage.replay }}</span>
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-1">
        <button
          v-for="level in ZOOM_LEVELS"
          :key="level"
          type="button"
          :aria-pressed="zoom === level ? 'true' : 'false'"
          :class="[
            'inline-flex h-6 cursor-pointer items-center rounded-md border border-solid px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            zoom === level
              ? 'border-border bg-secondary text-secondary-foreground'
              : 'border-transparent bg-transparent text-muted-foreground hover:text-foreground',
          ]"
          @click="zoom = level"
        >
          {{ level === 'fit' ? dict.stage.zoomFit : `${level}%` }}
        </button>
      </div>
    </div>

    <div
      :class="[
        'relative overflow-auto border-b border-solid border-border',
        stageTheme === 'dark' ? 'bg-[#0c0d10]' : 'bg-[#fafaf9]',
      ]"
    >
      <div class="relative mx-auto w-fit min-w-full" :style="iframeStyle">
        <iframe
          ref="iframeRef"
          :title="dict.stage.iframeTitle"
          sandbox="allow-same-origin"
          :srcdoc="srcDoc"
          class="block size-full border-0"
          @load="handleIframeLoad"
        />

        <svg
          v-if="hasOverlayContent && viewBox && svgFrameRect"
          aria-hidden="true"
          data-miter-overlay="true"
          :viewBox="`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`"
          preserveAspectRatio="none"
          class="pointer-events-none absolute"
          :style="{
            left: `${svgFrameRect.left}px`,
            top: `${svgFrameRect.top}px`,
            width: `${svgFrameRect.width}px`,
            height: `${svgFrameRect.height}px`,
          }"
        >
          <rect
            v-for="el in visibleElements"
            :key="`${el.order}-${el.selector}`"
            :x="el.bbox.x"
            :y="el.bbox.y"
            :width="el.bbox.width"
            :height="el.bbox.height"
            :fill="
              selectedSelector !== null && el.selector === selectedSelector
                ? 'rgba(239,68,68,0.12)'
                : 'none'
            "
            :stroke="
              (selectedSelector !== null && el.selector === selectedSelector) ||
              issueSelectors.has(el.selector)
                ? '#ef4444'
                : el.isText
                  ? '#f59e0b'
                  : '#3b82f6'
            "
            :stroke-width="selectedSelector !== null && el.selector === selectedSelector ? 2 : 1"
            :stroke-dasharray="
              (selectedSelector !== null && el.selector === selectedSelector) ||
              issueSelectors.has(el.selector)
                ? undefined
                : '4 3'
            "
            vector-effect="non-scaling-stroke"
          />
          <g
            v-for="(crossing, index) in probe?.edgeCrossings ?? []"
            :key="`${crossing.edgeSelector}-${crossing.textSelector}-${index}`"
          >
            <circle
              :cx="crossing.hitPoint.x"
              :cy="crossing.hitPoint.y"
              r="6"
              fill="rgba(217,56,41,0.2)"
              stroke="#d93829"
              stroke-width="1.5"
              vector-effect="non-scaling-stroke"
            />
            <line
              :x1="crossing.hitPoint.x - 9"
              :y1="crossing.hitPoint.y"
              :x2="crossing.hitPoint.x + 9"
              :y2="crossing.hitPoint.y"
              stroke="#d93829"
              stroke-width="1.5"
              vector-effect="non-scaling-stroke"
            />
            <line
              :x1="crossing.hitPoint.x"
              :y1="crossing.hitPoint.y - 9"
              :x2="crossing.hitPoint.x"
              :y2="crossing.hitPoint.y + 9"
              stroke="#d93829"
              stroke-width="1.5"
              vector-effect="non-scaling-stroke"
            />
          </g>
        </svg>
      </div>
    </div>

    <div
      class="flex flex-wrap items-center justify-between gap-2 bg-muted/20 px-3 py-2 text-[0.6875rem] text-muted-foreground"
    >
      <div class="flex flex-wrap items-center gap-2">
        <span
          class="inline-flex items-center rounded-full border border-solid border-border px-2 py-0.5 font-mono text-[0.625rem] text-foreground"
        >
          {{ staticResult.mountMode === 'web' ? dict.stage.mountWeb : dict.stage.mountStandalone }}
        </span>
        <div v-if="overlayEnabled" class="flex flex-wrap items-center gap-2.5">
          <span class="inline-flex items-center gap-1">
            <span class="inline-block size-2 rounded-xs bg-[#3b82f6]" />
            {{ dict.stage.legendElements }}
          </span>
          <span class="inline-flex items-center gap-1">
            <span class="inline-block size-2 rounded-xs bg-[#f59e0b]" />
            {{ dict.stage.legendText }}
          </span>
          <span class="inline-flex items-center gap-1">
            <span class="inline-block size-2 rounded-xs bg-[#ef4444]" />
            {{ dict.stage.legendIssue }}
          </span>
          <span class="inline-flex items-center gap-1">
            <span class="inline-block size-2 rounded-full bg-[#d93829]" />
            {{ dict.stage.legendCrossing }}
          </span>
        </div>
      </div>
      <span class="font-mono text-[0.625rem]">{{ dict.stage.sandboxNote }}</span>
    </div>
  </div>
</template>
