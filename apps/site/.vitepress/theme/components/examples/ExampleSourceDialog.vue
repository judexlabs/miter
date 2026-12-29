<script setup lang="ts">
import { Download, X } from 'lucide-vue-next';
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue';
import type { SiteExample } from '@/data/examples';
import type { ExamplesDictionary } from '@/i18n/dictionaries/examples';
import type { Locale } from '@/i18n/locales';
import CopyButton from '../CopyButton.vue';

const props = defineProps<{
  example: SiteExample | null;
  locale: Locale;
  dict: ExamplesDictionary;
}>();

const emit = defineEmits<{
  close: [];
}>();

const titleId = useId();
const descId = useId();
const tabBaseId = useId();
const variant = ref<'light' | 'dark'>('light');
const closeBtnRef = ref<HTMLButtonElement | null>(null);
const lightTabRef = ref<HTMLButtonElement | null>(null);
const darkTabRef = ref<HTMLButtonElement | null>(null);
let lastOpener: HTMLElement | null = null;
let keyListenerAttached = false;

const activeSource = computed(() => {
  if (!props.example) return '';
  return props.example.dualTheme && variant.value === 'dark' && props.example.darkSvg
    ? props.example.darkSvg
    : props.example.svg;
});

const activeFilename = computed(() => {
  if (!props.example) return 'example.svg';
  return props.example.dualTheme
    ? `${props.example.slug}-${variant.value}.svg`
    : `${props.example.slug}.svg`;
});

function triggerSvgDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault();
    emit('close');
  }
}

function attachKeyListener(): void {
  if (keyListenerAttached || typeof document === 'undefined') return;
  document.addEventListener('keydown', onKeyDown);
  keyListenerAttached = true;
}

function detachKeyListener(): void {
  if (!keyListenerAttached || typeof document === 'undefined') return;
  document.removeEventListener('keydown', onKeyDown);
  keyListenerAttached = false;
}

function restoreFocus(): void {
  const opener = lastOpener;
  lastOpener = null;
  opener?.focus();
}

watch(
  () => props.example,
  async (nextExample, prevExample) => {
    variant.value = 'light';
    if (nextExample !== null) {
      if (prevExample === null && typeof document !== 'undefined') {
        lastOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      }
      attachKeyListener();
      await nextTick();
      if (props.example !== null) {
        closeBtnRef.value?.focus();
      }
    } else if (prevExample !== null) {
      detachKeyListener();
      await nextTick();
      restoreFocus();
    }
  },
);

onBeforeUnmount(() => {
  detachKeyListener();
  lastOpener = null;
});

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
        ? 'light'
        : event.key === 'End'
          ? 'dark'
          : variant.value === 'light'
            ? 'dark'
            : 'light';
    variant.value = next;
    (next === 'light' ? lightTabRef.value : darkTabRef.value)?.focus();
  }
}

function onBackdropPointerDown(event: PointerEvent): void {
  if (event.button !== 0) return;
  if (event.target === event.currentTarget) {
    emit('close');
  }
}
</script>

<template>
  <Teleport v-if="example" to="body">
    <div
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      @pointerdown="onBackdropPointerDown"
    >
      <div
        role="dialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        :aria-describedby="descId"
        class="relative flex max-h-[90vh] w-full max-w-3xl flex-col gap-4 overflow-y-auto overscroll-contain rounded-xl border border-solid border-border bg-card p-5 text-card-foreground shadow-xl sm:p-6"
      >
        <div class="flex items-start justify-between gap-4">
          <div class="min-w-0 space-y-1.5">
            <div class="flex flex-wrap items-center gap-2">
              <h2 :id="titleId" class="m-0 text-base font-semibold text-foreground">
                {{ example.title[locale] }}
              </h2>
              <span
                class="inline-flex items-center rounded-full border border-solid border-border bg-transparent px-2 py-0.5 font-mono text-[0.6875rem] font-medium text-foreground"
              >
                {{ example.profile }}
              </span>
            </div>
            <p :id="descId" class="m-0 text-sm text-muted-foreground">
              {{ dict.sourceDialog.subtitle }}
            </p>
          </div>

          <button
            ref="closeBtnRef"
            type="button"
            aria-label="Close"
            class="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-solid border-transparent bg-transparent text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            @click="emit('close')"
          >
            <X class="size-4" aria-hidden="true" />
          </button>
        </div>

        <div v-if="example.dualTheme && example.darkSvg" class="w-full min-w-0 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div
              role="tablist"
              class="inline-flex items-center gap-1 rounded-lg border border-solid border-border bg-muted p-1"
            >
              <button
                :id="`${tabBaseId}-tab-light`"
                ref="lightTabRef"
                type="button"
                role="tab"
                :aria-selected="variant === 'light' ? 'true' : 'false'"
                :aria-controls="`${tabBaseId}-panel-light`"
                :tabindex="variant === 'light' ? 0 : -1"
                :class="[
                  'cursor-pointer rounded-md border border-solid px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  variant === 'light'
                    ? 'border-border bg-background text-foreground shadow-xs'
                    : 'border-transparent bg-transparent text-muted-foreground hover:text-foreground',
                ]"
                @click="variant = 'light'"
                @keydown="onTabKeyDown"
              >
                {{ dict.actions.lightSourceTab }}
              </button>
              <button
                :id="`${tabBaseId}-tab-dark`"
                ref="darkTabRef"
                type="button"
                role="tab"
                :aria-selected="variant === 'dark' ? 'true' : 'false'"
                :aria-controls="`${tabBaseId}-panel-dark`"
                :tabindex="variant === 'dark' ? 0 : -1"
                :class="[
                  'cursor-pointer rounded-md border border-solid px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  variant === 'dark'
                    ? 'border-border bg-background text-foreground shadow-xs'
                    : 'border-transparent bg-transparent text-muted-foreground hover:text-foreground',
                ]"
                @click="variant = 'dark'"
                @keydown="onTabKeyDown"
              >
                {{ dict.actions.darkSourceTab }}
              </button>
            </div>
            <div class="flex items-center gap-2">
              <CopyButton
                :text="activeSource"
                :label="dict.actions.copySvg"
                :copied-label="dict.actions.copied"
                :error-label="dict.actions.copyError"
              />
              <button
                type="button"
                class="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-solid border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                @click="triggerSvgDownload(activeFilename, activeSource)"
              >
                <Download class="size-3.5" aria-hidden="true" />
                <span>{{ dict.actions.downloadSvg }}</span>
              </button>
            </div>
          </div>

          <div
            v-show="variant === 'light'"
            :id="`${tabBaseId}-panel-light`"
            role="tabpanel"
            :aria-labelledby="`${tabBaseId}-tab-light`"
            class="min-w-0"
          >
            <pre
              class="m-0 max-h-96 w-full max-w-full overflow-auto rounded-lg border border-solid border-border bg-muted/40 p-3 font-mono text-xs leading-relaxed text-foreground"
            ><code>{{ example.svg }}</code></pre>
          </div>
          <div
            v-show="variant === 'dark'"
            :id="`${tabBaseId}-panel-dark`"
            role="tabpanel"
            :aria-labelledby="`${tabBaseId}-tab-dark`"
            class="min-w-0"
          >
            <pre
              class="m-0 max-h-96 w-full max-w-full overflow-auto rounded-lg border border-solid border-border bg-muted/40 p-3 font-mono text-xs leading-relaxed text-foreground"
            ><code>{{ example.darkSvg }}</code></pre>
          </div>
        </div>

        <div v-else class="min-w-0 space-y-3">
          <div class="flex items-center justify-end gap-2">
            <CopyButton
              :text="activeSource"
              :label="dict.actions.copySvg"
              :copied-label="dict.actions.copied"
              :error-label="dict.actions.copyError"
            />
            <button
              type="button"
              class="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-solid border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              @click="triggerSvgDownload(activeFilename, activeSource)"
            >
              <Download class="size-3.5" aria-hidden="true" />
              <span>{{ dict.actions.downloadSvg }}</span>
            </button>
          </div>
          <pre
            class="m-0 max-h-96 w-full max-w-full overflow-auto rounded-lg border border-solid border-border bg-muted/40 p-3 font-mono text-xs leading-relaxed text-foreground"
          ><code>{{ activeSource }}</code></pre>
        </div>
      </div>
    </div>
  </Teleport>
</template>
