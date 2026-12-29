<script setup lang="ts">
import type { Diagnostic } from '@judexlabs/miter-core/diagnostics';
import type { MiterProfile } from '@judexlabs/miter-core/types';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { BROKEN_PLAYGROUND_SAMPLES, EXAMPLES_MANIFEST, getExampleBySlug } from '@/data/examples';
import { LUCIDE_MANIFEST } from '@/data/lucide-icons';
import { getPlaygroundDictionary } from '@/i18n/dictionaries/playground';
import type { Locale } from '@/i18n/locales';
import {
  applyPlaygroundFix,
  type PlaygroundRenderedResult,
  runPlaygroundStatic,
} from '@/lib/playground-engine';
import { type FaultKind, injectSampleFault } from '@/lib/playground-sandbox';
import PlaygroundDiagnostics from './PlaygroundDiagnostics.vue';
import PlaygroundEditor from './PlaygroundEditor.vue';
import PlaygroundStage from './PlaygroundStage.vue';
import PlaygroundToolbar from './PlaygroundToolbar.vue';

const DEFAULT_SLUG = 'edge-verify-pipeline';
const EMPTY_RENDERED: PlaygroundRenderedResult = {
  probe: null,
  diagnostics: [],
  ranRuleIds: [],
  skippedRules: [],
};

const props = withDefaults(
  defineProps<{
    locale?: Locale;
  }>(),
  {
    locale: 'en',
  },
);

const dict = computed(() => getPlaygroundDictionary(props.locale));
const fallback = getExampleBySlug(DEFAULT_SLUG) ?? EXAMPLES_MANIFEST.examples[0];
const initialSvg =
  fallback?.svg ?? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"></svg>';

const activeSlug = ref(fallback?.slug ?? DEFAULT_SLUG);
const activeLabel = ref(fallback?.title[props.locale] ?? DEFAULT_SLUG);
const baselineSvg = ref(initialSvg);
const source = ref(initialSvg);
const debouncedSource = ref(initialSvg);
const undoSource = ref<string | null>(null);
const profileOverride = ref<MiterProfile | 'auto'>(fallback?.profile ?? 'auto');
const renderedResult = ref<PlaygroundRenderedResult>(EMPTY_RENDERED);
const selectedDiag = ref<Diagnostic | null>(null);
const selectedKey = ref<string | null>(null);
const focusLine = ref<number | null>(null);
const focusNonce = ref(0);

let debounceTimer: ReturnType<typeof setTimeout> | null = null;

function commitImmediate(nextSource: string): void {
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  source.value = nextSource;
  debouncedSource.value = nextSource;
}

onMounted(() => {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  const exampleSlug = params.get('example');
  const iconName = params.get('icon');

  if (exampleSlug) {
    const curated = getExampleBySlug(exampleSlug);
    if (curated) {
      activeSlug.value = curated.slug;
      activeLabel.value = curated.title[props.locale];
      baselineSvg.value = curated.svg;
      profileOverride.value = curated.profile;
      undoSource.value = null;
      commitImmediate(curated.svg);
      return;
    }
    const broken = BROKEN_PLAYGROUND_SAMPLES.find((s) => s.slug === exampleSlug);
    if (broken) {
      activeSlug.value = broken.slug;
      activeLabel.value = broken.title[props.locale];
      baselineSvg.value = broken.svg;
      profileOverride.value = broken.profile;
      undoSource.value = null;
      commitImmediate(broken.svg);
      return;
    }
  }

  if (iconName) {
    const lucide = LUCIDE_MANIFEST.icons.find((item) => item.name === iconName);
    if (lucide) {
      activeSlug.value = `icon-${lucide.name}`;
      activeLabel.value = `lucide: ${lucide.name}`;
      baselineSvg.value = lucide.svg;
      profileOverride.value = 'icon';
      undoSource.value = null;
      commitImmediate(lucide.svg);
    }
  }
});

onBeforeUnmount(() => {
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
});

const staticResult = computed(() =>
  runPlaygroundStatic(debouncedSource.value, profileOverride.value),
);

function handleSourceTyping(next: string): void {
  source.value = next;
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer);
  }
  debounceTimer = setTimeout(() => {
    debouncedSource.value = next;
    debounceTimer = null;
  }, 150);
}

function handleSelectPreset(
  slug: string,
  presetSvg: string,
  profile: MiterProfile | 'auto',
): void {
  const curated = getExampleBySlug(slug);
  const broken = BROKEN_PLAYGROUND_SAMPLES.find((s) => s.slug === slug);
  const nextStatic = runPlaygroundStatic(presetSvg, profile);
  const sameRenderedInputs =
    presetSvg === debouncedSource.value &&
    nextStatic.profile === staticResult.value.profile &&
    nextStatic.mountMode === staticResult.value.mountMode;
  activeSlug.value = slug;
  activeLabel.value = curated?.title[props.locale] ?? broken?.title[props.locale] ?? slug;
  baselineSvg.value = presetSvg;
  profileOverride.value = profile;
  undoSource.value = null;
  selectedDiag.value = null;
  selectedKey.value = null;
  if (!sameRenderedInputs) {
    renderedResult.value = EMPTY_RENDERED;
  }
  commitImmediate(presetSvg);
}

function handleUploadSvg(name: string, content: string): void {
  activeSlug.value = name.replace(/\.svg$/i, '') || 'uploaded';
  activeLabel.value = name;
  baselineSvg.value = content;
  profileOverride.value = 'auto';
  undoSource.value = null;
  selectedDiag.value = null;
  selectedKey.value = null;
  commitImmediate(content);
}

function handleAutoFix(): void {
  const fixed = applyPlaygroundFix(source.value, profileOverride.value);
  if (!fixed.changed) return;
  undoSource.value = source.value;
  commitImmediate(fixed.source);
}

function handleUndo(): void {
  if (undoSource.value === null) return;
  commitImmediate(undoSource.value);
  undoSource.value = null;
}

function handleReset(): void {
  undoSource.value = null;
  selectedDiag.value = null;
  selectedKey.value = null;
  commitImmediate(baselineSvg.value);
}

function handleInjectFault(fault: FaultKind): void {
  undoSource.value = source.value;
  commitImmediate(injectSampleFault(source.value, fault));
}

function handleApplyMotion(compiledSvg: string): void {
  undoSource.value = source.value;
  commitImmediate(compiledSvg);
}

function handleSelectDiagnostic(diag: Diagnostic, key: string): void {
  selectedDiag.value = diag;
  selectedKey.value = key;
  focusLine.value = diag.location.line;
  focusNonce.value += 1;
}
</script>

<template>
  <div class="mx-auto w-full max-w-7xl space-y-5 px-4 py-8 sm:px-6 sm:py-10">
    <section class="space-y-2">
      <h1 class="m-0 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
        {{ dict.title }}
      </h1>
      <p class="m-0 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        {{ dict.subtitle }}
      </p>
    </section>

    <PlaygroundToolbar
      :locale="locale"
      :dict="dict"
      :active-label="activeLabel"
      :active-slug="activeSlug"
      :source="source"
      :profile-override="profileOverride"
      :autofixable-count="staticResult.autofixableCount"
      :has-fatal="staticResult.fatal !== null"
      :can-undo="undoSource !== null"
      @select-preset="handleSelectPreset"
      @upload-svg="handleUploadSvg"
      @profile-change="(p) => (profileOverride = p)"
      @auto-fix="handleAutoFix"
      @undo="handleUndo"
      @reset="handleReset"
    />

    <div class="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
      <PlaygroundEditor
        :dict="dict"
        :source="source"
        :focus-line="focusLine"
        :focus-nonce="focusNonce"
        @change-source="handleSourceTyping"
        @inject-fault="handleInjectFault"
        @apply-motion="handleApplyMotion"
      />

      <div class="flex flex-col gap-4">
        <PlaygroundStage
          :dict="dict"
          :source="debouncedSource"
          :static-result="staticResult"
          :rendered-result="renderedResult"
          :selected-diagnostic="selectedDiag"
          @rendered-update="(r) => (renderedResult = r)"
        />

        <PlaygroundDiagnostics
          :locale="locale"
          :dict="dict"
          :static-result="staticResult"
          :rendered-result="renderedResult"
          :selected-key="selectedKey"
          @select-diagnostic="handleSelectDiagnostic"
        />
      </div>
    </div>
  </div>
</template>
