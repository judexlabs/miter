<script setup lang="ts">
import {
  animateSvg,
  PRESET_NAMES,
  type MotionTrigger,
  type PresetName,
} from '@judexlabs/miter-motion';
import { RotateCcw } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import { useData } from 'vitepress';
import type { IconsDictionary } from '@/i18n/dictionaries/icons';
import CopyButton from '../CopyButton.vue';

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <rect x="4" y="4" width="16" height="16" rx="3" />
  <path d="m9 12 2 2 4-4" />
</svg>`;

const TRIGGERS: readonly MotionTrigger[] = ['hover', 'active', 'mount', 'ambient'];

defineProps<{
  dict: IconsDictionary;
}>();

const { isDark } = useData();
const source = ref(SAMPLE_SVG);
const preset = ref<PresetName>('draw');
const trigger = ref<MotionTrigger>('hover');
const replayCount = ref(1);

const compiled = computed(() => {
  try {
    return {
      ok: true as const,
      result: animateSvg(source.value, preset.value, { trigger: trigger.value }),
    };
  } catch (error) {
    return {
      ok: false as const,
      message: error instanceof Error ? error.message : String(error),
    };
  }
});

// WHY: Render arbitrary user-supplied SVG inside an opaque-origin sandbox="" iframe (no allow-scripts, no allow-same-origin) to prevent DOM XSS and host-page CSS injection.
const previewSrcDoc = computed(() => {
  if (!compiled.value.ok) return '';
  const dark = isDark.value;
  const fg = dark ? 'oklch(0.965 0 0)' : 'oklch(0.145 0 0)';
  const bg = dark ? 'oklch(0.185 0 0)' : 'oklch(1 0 0)';
  const scheme = dark ? 'dark' : 'light';
  return `<!doctype html>
<html lang="en" data-theme="${scheme}">
<head>
<meta charset="utf-8">
<style>
:root { color-scheme: ${scheme}; }
html, body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  background: ${bg};
  color: ${fg};
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.miter-trigger {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.miter-trigger > svg {
  display: block;
  width: 56px;
  height: 56px;
  max-width: 100%;
  max-height: 100%;
}
</style>
</head>
<body>
<div class="miter-trigger" data-state="active" data-replay="${replayCount.value}">${compiled.value.result.svg}</div>
</body>
</html>`;
});

function selectPreset(item: PresetName): void {
  preset.value = item;
  replayCount.value += 1;
}

function selectTrigger(item: MotionTrigger): void {
  trigger.value = item;
  replayCount.value += 1;
}
</script>

<template>
  <section
    id="playground"
    class="rounded-xl border border-solid border-border bg-card p-5 text-card-foreground sm:p-6"
    aria-labelledby="svg-motion-playground-heading"
  >
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2
          id="svg-motion-playground-heading"
          class="m-0 text-lg font-semibold tracking-tight text-foreground"
        >
          {{ dict.playground.title }}
        </h2>
        <p class="m-0 mt-1 max-w-2xl text-sm text-muted-foreground">
          {{ dict.playground.description }}
        </p>
      </div>
      <button
        type="button"
        class="inline-flex h-7 cursor-pointer items-center rounded-md border border-solid border-transparent bg-transparent px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        @click="source = SAMPLE_SVG"
      >
        {{ dict.playground.sampleLabel }}
      </button>
    </div>

    <div class="mt-5 grid gap-5 lg:grid-cols-[1.2fr_1fr]">
      <div class="space-y-4">
        <div class="space-y-1.5">
          <label
            for="miter-playground-svg"
            class="block text-xs font-medium text-foreground"
          >
            {{ dict.playground.inputLabel }}
          </label>
          <textarea
            id="miter-playground-svg"
            v-model="source"
            rows="6"
            spellcheck="false"
            class="flex w-full rounded-md border border-solid border-input bg-background px-3 py-2 font-mono text-xs leading-relaxed text-foreground shadow-xs placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          />
        </div>

        <div class="space-y-2">
          <div class="text-xs font-medium text-muted-foreground">
            {{ dict.playground.presetLabel }}
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="item in PRESET_NAMES"
              :key="item"
              type="button"
              :aria-pressed="preset === item ? 'true' : 'false'"
              :class="[
                'inline-flex h-6 cursor-pointer items-center rounded-md border border-solid px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                preset === item
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-foreground hover:bg-muted',
              ]"
              @click="selectPreset(item)"
            >
              {{ item }}
            </button>
          </div>
        </div>

        <div class="space-y-2">
          <div class="text-xs font-medium text-muted-foreground">
            {{ dict.playground.triggerLabel }}
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="item in TRIGGERS"
              :key="item"
              type="button"
              :aria-pressed="trigger === item ? 'true' : 'false'"
              :class="[
                'inline-flex h-6 cursor-pointer items-center rounded-md border border-solid px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                trigger === item
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-foreground hover:bg-muted',
              ]"
              @click="selectTrigger(item)"
            >
              {{ item }}
            </button>
          </div>
        </div>
      </div>

      <div
        class="flex flex-col justify-between gap-4 rounded-lg border border-solid border-border bg-muted/40 p-4"
      >
        <template v-if="compiled.ok">
          <div class="flex flex-1 flex-col items-center justify-center gap-3 py-6">
            <iframe
              :key="`${compiled.result.scopeId}-${replayCount}`"
              :title="dict.playground.title"
              sandbox=""
              :srcdoc="previewSrcDoc"
              class="block size-24 overflow-hidden rounded-xl border border-solid border-border bg-background shadow-xs"
            />
            <div class="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                class="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-solid border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                @click="replayCount += 1"
              >
                <RotateCcw class="size-3.5" aria-hidden="true" />
                <span>{{ dict.playground.replay }}</span>
              </button>
              <CopyButton
                :text="compiled.result.svg"
                :label="dict.playground.copySvg"
                :copied-label="dict.dialog.copied"
                :error-label="dict.dialog.copyError"
              />
            </div>
          </div>
          <p class="m-0 text-center text-xs text-muted-foreground">
            {{ dict.playground.complianceNote }}
          </p>
        </template>
        <div
          v-else
          role="alert"
          class="rounded-md border border-solid border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <strong>{{ dict.playground.errorPrefix }}</strong> {{ compiled.message }}
        </div>
      </div>
    </div>
  </section>
</template>
