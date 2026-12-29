<script setup lang="ts">
import type { MiterProfile } from '@judexlabs/miter-core/types';
import {
  ChevronDown,
  Download,
  RotateCcw,
  Undo2,
  Upload,
  WandSparkles,
} from 'lucide-vue-next';
import { onBeforeUnmount, ref, useId } from 'vue';
import { BROKEN_PLAYGROUND_SAMPLES, EXAMPLES_MANIFEST } from '@/data/examples';
import type { PlaygroundDictionary } from '@/i18n/dictionaries/playground';
import type { Locale } from '@/i18n/locales';
import CopyButton from '../CopyButton.vue';

const MAX_UPLOAD_BYTES = 256 * 1024;
const PROFILE_OPTIONS: readonly (MiterProfile | 'auto')[] = [
  'auto',
  'diagram',
  'illustration',
  'standalone',
  'icon',
];

const props = defineProps<{
  locale: Locale;
  dict: PlaygroundDictionary;
  activeLabel: string;
  activeSlug: string;
  source: string;
  profileOverride: MiterProfile | 'auto';
  autofixableCount: number;
  hasFatal: boolean;
  canUndo: boolean;
}>();

const emit = defineEmits<{
  selectPreset: [slug: string, source: string, profile: MiterProfile | 'auto'];
  uploadSvg: [name: string, content: string];
  profileChange: [profile: MiterProfile | 'auto'];
  autoFix: [];
  undo: [];
  reset: [];
}>();

const presetMenuId = useId();
const profileMenuId = useId();
const openMenu = ref<'preset' | 'profile' | null>(null);
const presetWrapRef = ref<HTMLDivElement | null>(null);
const profileWrapRef = ref<HTMLDivElement | null>(null);
const presetTriggerRef = ref<HTMLButtonElement | null>(null);
const profileTriggerRef = ref<HTMLButtonElement | null>(null);
const fileInputRef = ref<HTMLInputElement | null>(null);
const uploadError = ref<string | null>(null);

let listenersAttached = false;

function closeMenu(returnFocus: boolean): void {
  const prev = openMenu.value;
  openMenu.value = null;
  detachListeners();
  if (returnFocus) {
    if (prev === 'preset') presetTriggerRef.value?.focus();
    else if (prev === 'profile') profileTriggerRef.value?.focus();
  }
}

function isInsideActiveMenu(target: EventTarget | null): boolean {
  if (!(target instanceof Node)) return false;
  if (openMenu.value === 'preset') {
    return presetWrapRef.value?.contains(target) ?? false;
  }
  if (openMenu.value === 'profile') {
    return profileWrapRef.value?.contains(target) ?? false;
  }
  return false;
}

function onDocumentPointerDown(event: PointerEvent): void {
  if (event.button !== 0) return;
  if (!isInsideActiveMenu(event.target)) {
    closeMenu(false);
  }
}

function onDocumentFocusIn(event: FocusEvent): void {
  if (!isInsideActiveMenu(event.target)) {
    closeMenu(false);
  }
}

function onDocumentKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault();
    closeMenu(true);
  }
}

function attachListeners(): void {
  if (listenersAttached || typeof document === 'undefined') return;
  document.addEventListener('pointerdown', onDocumentPointerDown);
  document.addEventListener('focusin', onDocumentFocusIn);
  document.addEventListener('keydown', onDocumentKeyDown);
  listenersAttached = true;
}

function detachListeners(): void {
  if (!listenersAttached || typeof document === 'undefined') return;
  document.removeEventListener('pointerdown', onDocumentPointerDown);
  document.removeEventListener('focusin', onDocumentFocusIn);
  document.removeEventListener('keydown', onDocumentKeyDown);
  listenersAttached = false;
}

onBeforeUnmount(() => {
  detachListeners();
});

function toggleMenu(menu: 'preset' | 'profile'): void {
  if (openMenu.value === menu) {
    closeMenu(false);
    return;
  }
  openMenu.value = menu;
  attachListeners();
}

function choosePreset(slug: string, svg: string, profile: MiterProfile | 'auto'): void {
  closeMenu(true);
  emit('selectPreset', slug, svg, profile);
}

function chooseProfile(option: MiterProfile | 'auto'): void {
  closeMenu(true);
  emit('profileChange', option);
}

function downloadSvg(): void {
  const blob = new Blob([props.source], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${props.activeSlug || 'playground'}.svg`;
  link.click();
  URL.revokeObjectURL(url);
}

function handleFileChange(event: Event): void {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  if (file.size > MAX_UPLOAD_BYTES) {
    uploadError.value = props.dict.toolbar.uploadTooLarge;
    return;
  }
  uploadError.value = null;
  void file
    .text()
    .then((text) => {
      emit('uploadSvg', file.name, text);
    })
    .catch(() => {
      uploadError.value = props.dict.toolbar.uploadError;
    });
}
</script>

<template>
  <div class="flex flex-col gap-2 rounded-xl border border-solid border-border bg-card p-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <div ref="presetWrapRef" class="relative">
          <button
            ref="presetTriggerRef"
            type="button"
            aria-haspopup="menu"
            :aria-expanded="openMenu === 'preset' ? 'true' : 'false'"
            :aria-controls="presetMenuId"
            class="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-solid border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            @click="toggleMenu('preset')"
          >
            <span class="max-w-52 truncate">{{ activeLabel }}</span>
            <ChevronDown class="size-3.5 text-muted-foreground" aria-hidden="true" />
          </button>

          <div
            v-if="openMenu === 'preset'"
            :id="presetMenuId"
            role="menu"
            class="absolute top-full left-0 z-40 mt-1.5 max-h-96 w-80 overflow-y-auto overscroll-contain rounded-lg border border-solid border-border bg-popover p-1 text-popover-foreground shadow-lg sm:w-96"
          >
            <div class="px-2.5 py-1.5 font-mono text-[0.6875rem] font-medium text-muted-foreground">
              {{ dict.toolbar.verifiedGroup }}
            </div>
            <button
              v-for="example in EXAMPLES_MANIFEST.examples"
              :key="example.slug"
              type="button"
              role="menuitemradio"
              :aria-checked="activeSlug === example.slug ? 'true' : 'false'"
              :class="[
                'flex w-full cursor-pointer items-center justify-between gap-3 rounded-md border-0 px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                activeSlug === example.slug ? 'bg-accent text-accent-foreground' : 'bg-transparent text-popover-foreground',
              ]"
              @click="choosePreset(example.slug, example.svg, example.profile)"
            >
              <span class="truncate">{{ example.title[locale] }}</span>
              <span
                class="shrink-0 rounded-full border border-solid border-border px-1.5 py-0.5 font-mono text-[0.625rem] text-muted-foreground"
              >
                {{ example.profile }}
              </span>
            </button>

            <div class="my-1 h-px bg-border" role="separator" />

            <div class="px-2.5 py-1.5 font-mono text-[0.6875rem] font-medium text-muted-foreground">
              {{ dict.toolbar.flawedGroup }}
            </div>
            <button
              v-for="sample in BROKEN_PLAYGROUND_SAMPLES"
              :key="sample.slug"
              type="button"
              role="menuitemradio"
              :aria-checked="activeSlug === sample.slug ? 'true' : 'false'"
              :class="[
                'flex w-full cursor-pointer items-center justify-between gap-3 rounded-md border-0 px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                activeSlug === sample.slug ? 'bg-accent text-accent-foreground' : 'bg-transparent text-popover-foreground',
              ]"
              @click="choosePreset(sample.slug, sample.svg, sample.profile)"
            >
              <span class="truncate">{{ sample.title[locale] }}</span>
              <span
                class="shrink-0 rounded-full border border-solid border-destructive/40 bg-destructive/10 px-1.5 py-0.5 font-mono text-[0.625rem] text-destructive"
              >
                {{ sample.profile }}
              </span>
            </button>
          </div>
        </div>

        <div ref="profileWrapRef" class="relative">
          <button
            ref="profileTriggerRef"
            type="button"
            aria-haspopup="menu"
            :aria-expanded="openMenu === 'profile' ? 'true' : 'false'"
            :aria-controls="profileMenuId"
            class="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-solid border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            @click="toggleMenu('profile')"
          >
            <span class="text-muted-foreground">{{ dict.toolbar.profileLabel }}:</span>
            <span class="font-mono text-xs">
              {{ profileOverride === 'auto' ? dict.toolbar.profileAuto : profileOverride }}
            </span>
            <ChevronDown class="size-3.5 text-muted-foreground" aria-hidden="true" />
          </button>

          <div
            v-if="openMenu === 'profile'"
            :id="profileMenuId"
            role="menu"
            class="absolute top-full left-0 z-40 mt-1.5 min-w-36 rounded-lg border border-solid border-border bg-popover p-1 text-popover-foreground shadow-lg"
          >
            <button
              v-for="option in PROFILE_OPTIONS"
              :key="option"
              type="button"
              role="menuitemradio"
              :aria-checked="profileOverride === option ? 'true' : 'false'"
              :class="[
                'flex w-full cursor-pointer items-center rounded-md border-0 px-2.5 py-1.5 text-left font-mono text-xs transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                profileOverride === option ? 'bg-accent text-accent-foreground font-semibold' : 'bg-transparent text-popover-foreground',
              ]"
              @click="chooseProfile(option)"
            >
              {{ option === 'auto' ? dict.toolbar.profileAuto : option }}
            </button>
          </div>
        </div>

        <input
          ref="fileInputRef"
          type="file"
          accept=".svg,image/svg+xml"
          class="hidden"
          @change="handleFileChange"
        />
        <button
          type="button"
          class="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-solid border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          @click="fileInputRef?.click()"
        >
          <Upload class="size-3.5" aria-hidden="true" />
          <span>{{ dict.toolbar.uploadSvg }}</span>
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          :disabled="hasFatal || autofixableCount === 0"
          class="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-solid border-primary bg-primary px-2.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-45"
          @click="emit('autoFix')"
        >
          <WandSparkles class="size-3.5" aria-hidden="true" />
          <span>{{ dict.toolbar.autoFix }}</span>
          <span
            v-if="autofixableCount > 0"
            class="ml-0.5 rounded bg-background/20 px-1.5 font-mono text-[0.6875rem] tabular-nums"
          >
            {{ autofixableCount }}
          </span>
        </button>

        <button
          type="button"
          :disabled="!canUndo"
          class="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-solid border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-45"
          @click="emit('undo')"
        >
          <Undo2 class="size-3.5" aria-hidden="true" />
          <span>{{ dict.toolbar.undo }}</span>
        </button>

        <button
          type="button"
          class="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-solid border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          @click="emit('reset')"
        >
          <RotateCcw class="size-3.5" aria-hidden="true" />
          <span class="hidden sm:inline">{{ dict.toolbar.reset }}</span>
        </button>

        <CopyButton
          :text="source"
          :label="dict.toolbar.copySvg"
          :copied-label="dict.toolbar.copied"
          :error-label="dict.toolbar.copyError"
        />

        <button
          type="button"
          class="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-solid border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          @click="downloadSvg"
        >
          <Download class="size-3.5" aria-hidden="true" />
          <span class="hidden sm:inline">{{ dict.toolbar.downloadSvg }}</span>
        </button>
      </div>
    </div>

    <div
      v-if="uploadError"
      role="alert"
      class="rounded-md border border-solid border-destructive/40 bg-destructive/10 px-3 py-1.5 text-xs text-destructive"
    >
      {{ uploadError }}
    </div>
  </div>
</template>
