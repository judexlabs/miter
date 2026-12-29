<script setup lang="ts">
import {
  animateSvg,
  PRESET_NAMES,
  type MotionTrigger,
  type PresetName,
} from '@judexlabs/miter-motion';
import { computed, nextTick, ref, useId, watch } from 'vue';
import type { PlaygroundDictionary } from '@/i18n/dictionaries/playground';
import type { FaultKind } from '@/lib/playground-sandbox';

const FAULT_KINDS: readonly FaultKind[] = [
  'remove-viewbox',
  'hardcode-hex',
  'overflow-text',
  'strip-reduced-motion',
];
const TRIGGERS: readonly MotionTrigger[] = ['hover', 'active', 'mount', 'ambient'];

const props = defineProps<{
  dict: PlaygroundDictionary;
  source: string;
  focusLine: number | null;
  focusNonce: number;
}>();

const emit = defineEmits<{
  changeSource: [next: string];
  injectFault: [fault: FaultKind];
  applyMotion: [compiledSvg: string];
}>();

const tabBaseId = useId();
const activeTab = ref<'source' | 'motion'>('source');
const sourceTabRef = ref<HTMLButtonElement | null>(null);
const motionTabRef = ref<HTMLButtonElement | null>(null);
const textareaRef = ref<HTMLTextAreaElement | null>(null);
const gutterRef = ref<HTMLDivElement | null>(null);

const preset = ref<PresetName>('pop');
const trigger = ref<MotionTrigger>('hover');
const motionNotice = ref<{ readonly ok: boolean; readonly text: string } | null>(null);

const lineCount = computed(() => props.source.split('\n').length);
const lineNumbers = computed(() => Array.from({ length: lineCount.value }, (_, index) => index + 1));

watch(
  () => [props.focusLine, props.focusNonce] as const,
  async ([line]) => {
    if (!line) return;
    activeTab.value = 'source';
    await nextTick();
    const el = textareaRef.value;
    if (!el) return;
    const lines = props.source.split('\n');
    const targetIdx = Math.max(0, Math.min(lines.length - 1, line - 1));
    let startOffset = 0;
    for (let i = 0; i < targetIdx; i += 1) {
      startOffset += (lines[i]?.length ?? 0) + 1;
    }
    const endOffset = startOffset + (lines[targetIdx]?.length ?? 0);
    el.focus();
    el.setSelectionRange(startOffset, endOffset);
    const lineHeightPx = 19.5;
    el.scrollTop = Math.max(0, targetIdx * lineHeightPx - el.clientHeight * 0.35);
    if (gutterRef.value) {
      gutterRef.value.scrollTop = el.scrollTop;
    }
  },
);

function onSourceInput(event: Event): void {
  const el = event.target as HTMLTextAreaElement;
  motionNotice.value = null;
  emit('changeSource', el.value);
}

function onSourceScroll(event: Event): void {
  const el = event.target as HTMLTextAreaElement;
  if (gutterRef.value) {
    gutterRef.value.scrollTop = el.scrollTop;
  }
}

function onInjectFault(fault: FaultKind): void {
  motionNotice.value = null;
  emit('injectFault', fault);
}

function handleApplyMotion(): void {
  try {
    const compiled = animateSvg(props.source, preset.value, { trigger: trigger.value });
    emit('applyMotion', compiled.svg);
    motionNotice.value = { ok: true, text: props.dict.editor.motionApplied };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    motionNotice.value = { ok: false, text: `${props.dict.editor.motionErrorPrefix} ${message}` };
  }
}

function onTabKeyDown(event: KeyboardEvent): void {
  if (
    event.key === 'ArrowLeft' ||
    event.key === 'ArrowRight' ||
    event.key === 'Home' ||
    event.key === 'End'
  ) {
    event.preventDefault();
    const next =
      event.key === 'Home'
        ? 'source'
        : event.key === 'End'
          ? 'motion'
          : activeTab.value === 'source'
            ? 'motion'
            : 'source';
    activeTab.value = next;
    (next === 'source' ? sourceTabRef.value : motionTabRef.value)?.focus();
  }
}
</script>

<template>
  <div
    class="flex min-h-[28rem] flex-col overflow-hidden rounded-xl border border-solid border-border bg-card lg:min-h-[42rem]"
  >
    <div
      class="flex items-center justify-between border-b border-solid border-border bg-muted/30 px-3 py-2"
    >
      <div
        role="tablist"
        class="inline-flex items-center gap-1 rounded-lg border border-solid border-border bg-muted p-1"
      >
        <button
          :id="`${tabBaseId}-tab-source`"
          ref="sourceTabRef"
          type="button"
          role="tab"
          :aria-selected="activeTab === 'source' ? 'true' : 'false'"
          :aria-controls="`${tabBaseId}-panel-source`"
          :tabindex="activeTab === 'source' ? 0 : -1"
          :class="[
            'cursor-pointer rounded-md border border-solid px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            activeTab === 'source'
              ? 'border-border bg-background text-foreground shadow-xs'
              : 'border-transparent bg-transparent text-muted-foreground hover:text-foreground',
          ]"
          @click="activeTab = 'source'"
          @keydown="onTabKeyDown"
        >
          {{ dict.editor.sourceTab }}
        </button>
        <button
          :id="`${tabBaseId}-tab-motion`"
          ref="motionTabRef"
          type="button"
          role="tab"
          :aria-selected="activeTab === 'motion' ? 'true' : 'false'"
          :aria-controls="`${tabBaseId}-panel-motion`"
          :tabindex="activeTab === 'motion' ? 0 : -1"
          :class="[
            'cursor-pointer rounded-md border border-solid px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            activeTab === 'motion'
              ? 'border-border bg-background text-foreground shadow-xs'
              : 'border-transparent bg-transparent text-muted-foreground hover:text-foreground',
          ]"
          @click="activeTab = 'motion'"
          @keydown="onTabKeyDown"
        >
          {{ dict.editor.motionTab }}
        </button>
      </div>
      <span class="font-mono text-[0.6875rem] text-muted-foreground tabular-nums">
        {{ lineCount }} lines
      </span>
    </div>

    <div
      v-show="activeTab === 'source'"
      :id="`${tabBaseId}-panel-source`"
      role="tabpanel"
      :aria-labelledby="`${tabBaseId}-tab-source`"
      class="flex flex-1 flex-col"
    >
      <div
        class="relative flex min-h-80 flex-1 overflow-hidden border-b border-solid border-border bg-background"
      >
        <div
          ref="gutterRef"
          aria-hidden="true"
          class="w-11 shrink-0 overflow-hidden border-r border-solid border-border bg-muted/30 py-3 pr-2 text-right font-mono text-xs leading-[1.625] text-muted-foreground select-none tabular-nums"
        >
          <div
            v-for="num in lineNumbers"
            :key="num"
            :class="focusLine === num ? 'font-semibold text-foreground' : ''"
          >
            {{ num }}
          </div>
        </div>
        <label for="miter-workbench-source" class="sr-only">
          {{ dict.editor.sourceLabel }}
        </label>
        <textarea
          id="miter-workbench-source"
          ref="textareaRef"
          :value="source"
          spellcheck="false"
          class="min-h-80 flex-1 resize-none border-0 bg-transparent p-3 font-mono text-xs leading-[1.625] whitespace-pre text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          @input="onSourceInput"
          @scroll="onSourceScroll"
        />
      </div>

      <div class="flex flex-wrap items-center gap-1.5 bg-muted/20 px-3 py-2.5">
        <span class="mr-1 text-[0.6875rem] font-medium text-muted-foreground">
          {{ dict.editor.breakHeading }}
        </span>
        <button
          v-for="fault in FAULT_KINDS"
          :key="fault"
          type="button"
          class="inline-flex h-6 cursor-pointer items-center rounded-md border border-solid border-border bg-background px-2 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          @click="onInjectFault(fault)"
        >
          {{ dict.editor.faults[fault] }}
        </button>
      </div>
    </div>

    <div
      v-show="activeTab === 'motion'"
      :id="`${tabBaseId}-panel-motion`"
      role="tabpanel"
      :aria-labelledby="`${tabBaseId}-tab-motion`"
      class="flex flex-1 flex-col gap-5 p-4"
    >
      <div class="space-y-2">
        <div class="text-xs font-medium text-foreground">{{ dict.editor.presetLabel }}</div>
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
            @click="preset = item"
          >
            {{ item }}
          </button>
        </div>
      </div>

      <div class="space-y-2">
        <div class="text-xs font-medium text-foreground">{{ dict.editor.triggerLabel }}</div>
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
            @click="trigger = item"
          >
            {{ item }}
          </button>
        </div>
      </div>

      <div>
        <button
          type="button"
          class="inline-flex h-7 cursor-pointer items-center rounded-md border border-solid border-primary bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          @click="handleApplyMotion"
        >
          {{ dict.editor.applyMotion }}
        </button>
      </div>

      <div
        v-if="motionNotice"
        :role="motionNotice.ok ? 'status' : 'alert'"
        :class="[
          'rounded-md border border-solid px-3 py-2 text-xs',
          motionNotice.ok
            ? 'border-success/35 bg-success/10 text-success'
            : 'border-destructive/40 bg-destructive/10 text-destructive',
        ]"
      >
        {{ motionNotice.text }}
      </div>
    </div>
  </div>
</template>
