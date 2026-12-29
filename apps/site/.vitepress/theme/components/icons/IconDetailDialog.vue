<script setup lang="ts">
import { ArrowUpRight, RotateCcw, X } from 'lucide-vue-next';
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue';
import type { SiteLucideIcon } from '@/data/lucide-icons';
import type { IconsDictionary } from '@/i18n/dictionaries/icons';
import type { Locale } from '@/i18n/locales';
import { toSitePath } from '@/i18n/urls';
import CopyButton from '../CopyButton.vue';

type DialogTab = 'preview' | 'svg' | 'recipe';

const TAB_KEYS: readonly DialogTab[] = ['preview', 'svg', 'recipe'];

const props = defineProps<{
  icon: SiteLucideIcon | null;
  locale: Locale;
  dict: IconsDictionary;
}>();

const emit = defineEmits<{
  close: [];
}>();

const titleId = useId();
const descId = useId();
const tabBaseId = useId();
const activeTab = ref<DialogTab>('preview');
const replayCount = ref(1);
const closeBtnRef = ref<HTMLButtonElement | null>(null);
const tabRefs = ref<Array<HTMLButtonElement | null>>([]);
let lastOpener: HTMLElement | null = null;
let keyListenerAttached = false;

function toCamelCase(name: string): string {
  return name.replace(/-([a-z0-9])/g, (_, ch: string) => ch.toUpperCase());
}

const importSnippet = computed(() =>
  props.icon
    ? `import { ${toCamelCase(props.icon.name)} } from '@judexlabs/miter-lucide/${props.icon.name}';`
    : '',
);

const recipeJson = computed(() => (props.icon ? JSON.stringify(props.icon.recipe, null, 2) : ''));

const triggerLabel = computed(() => {
  const value = props.icon?.recipe['trigger'];
  return typeof value === 'string' ? value : 'hover';
});

const partEntries = computed(() => (props.icon ? Object.entries(props.icon.parts) : []));

const playgroundHref = computed(() =>
  props.icon
    ? `${toSitePath('/playground', props.locale)}?icon=${encodeURIComponent(props.icon.name)}`
    : toSitePath('/playground', props.locale),
);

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
  () => props.icon,
  async (nextIcon, prevIcon) => {
    activeTab.value = 'preview';
    replayCount.value = 1;
    if (nextIcon !== null) {
      if (prevIcon === null && typeof document !== 'undefined') {
        lastOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      }
      attachKeyListener();
      await nextTick();
      if (props.icon !== null) {
        closeBtnRef.value?.focus();
      }
    } else if (prevIcon !== null) {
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

function tabLabel(tab: DialogTab): string {
  if (tab === 'svg') return props.dict.dialog.svgTab;
  if (tab === 'recipe') return props.dict.dialog.recipeTab;
  return props.dict.dialog.previewTab;
}

function onTabKeyDown(event: KeyboardEvent, index: number): void {
  let nextIndex = index;
  if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
  else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
  else if (event.key === 'Home') nextIndex = 0;
  else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
  else return;
  event.preventDefault();
  const nextTab = TAB_KEYS[nextIndex];
  if (nextTab !== undefined) {
    activeTab.value = nextTab;
    tabRefs.value[nextIndex]?.focus();
  }
}

function onBackdropPointerDown(event: PointerEvent): void {
  if (event.button !== 0) return;
  if (event.target === event.currentTarget) {
    emit('close');
  }
}

function setTabRef(el: unknown, index: number): void {
  tabRefs.value[index] = el instanceof HTMLButtonElement ? el : null;
}
</script>

<template>
  <Teleport v-if="icon" to="body">
    <div
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      @pointerdown="onBackdropPointerDown"
    >
      <div
        role="dialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        :aria-describedby="descId"
        class="relative flex max-h-[90vh] w-full max-w-2xl flex-col gap-4 overflow-y-auto overscroll-contain rounded-xl border border-solid border-border bg-card p-5 text-card-foreground shadow-xl sm:p-6"
      >
        <div class="flex items-start justify-between gap-4">
          <div class="min-w-0 space-y-1.5">
            <div class="flex flex-wrap items-center gap-2">
              <h2 :id="titleId" class="m-0 font-mono text-base font-semibold text-foreground">
                {{ icon.name }}
              </h2>
              <span
                class="inline-flex items-center rounded-full border border-solid border-border bg-transparent px-2 py-0.5 text-[0.6875rem] font-medium text-foreground"
              >
                {{ dict.archetypes[icon.archetype] }}
              </span>
              <span
                class="inline-flex items-center rounded-full border border-solid border-border bg-secondary px-2 py-0.5 font-mono text-[0.6875rem] font-medium text-secondary-foreground"
              >
                {{ triggerLabel }}
              </span>
            </div>
            <p :id="descId" class="m-0 text-sm text-muted-foreground">
              {{ icon.description }}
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

        <div class="w-full space-y-3">
          <div
            role="tablist"
            class="inline-flex flex-wrap items-center gap-1 rounded-lg border border-solid border-border bg-muted p-1"
          >
            <button
              v-for="(tab, index) in TAB_KEYS"
              :id="`${tabBaseId}-tab-${tab}`"
              :key="tab"
              :ref="(el) => setTabRef(el, index)"
              type="button"
              role="tab"
              :aria-selected="activeTab === tab ? 'true' : 'false'"
              :aria-controls="`${tabBaseId}-panel-${tab}`"
              :tabindex="activeTab === tab ? 0 : -1"
              :class="[
                'cursor-pointer rounded-md border border-solid px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                activeTab === tab
                  ? 'border-border bg-background text-foreground shadow-xs'
                  : 'border-transparent bg-transparent text-muted-foreground hover:text-foreground',
              ]"
              @click="activeTab = tab"
              @keydown="onTabKeyDown($event, index)"
            >
              {{ tabLabel(tab) }}
            </button>
          </div>

          <div
            v-show="activeTab === 'preview'"
            :id="`${tabBaseId}-panel-preview`"
            role="tabpanel"
            :aria-labelledby="`${tabBaseId}-tab-preview`"
            class="space-y-4"
          >
            <div
              class="flex flex-col items-center justify-center gap-3 rounded-lg border border-solid border-border bg-muted/40 py-8"
            >
              <div
                :key="`${icon.name}-${replayCount}`"
                data-state="active"
                class="miter-trigger flex size-24 items-center justify-center rounded-xl border border-solid border-border bg-card text-foreground shadow-xs [&_svg]:size-16"
                v-html="icon.svg"
              />
              <div class="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  class="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-solid border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  @click="replayCount += 1"
                >
                  <RotateCcw class="size-3.5" aria-hidden="true" />
                  <span>{{ dict.dialog.replay }}</span>
                </button>
                <a
                  :href="playgroundHref"
                  class="inline-flex h-7 items-center gap-1.5 rounded-md border border-solid border-primary bg-primary px-2.5 text-xs font-medium text-primary-foreground no-underline transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span>{{ dict.dialog.openInPlayground }}</span>
                  <ArrowUpRight class="size-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div class="space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-medium text-muted-foreground">
                  {{ dict.dialog.importLabel }}
                </span>
                <CopyButton
                  :text="importSnippet"
                  :label="dict.dialog.copyImport"
                  :copied-label="dict.dialog.copied"
                  :error-label="dict.dialog.copyError"
                />
              </div>
              <pre
                class="m-0 overflow-x-auto rounded-md border border-solid border-border bg-muted/50 px-3 py-2 font-mono text-xs text-foreground"
              ><code>{{ importSnippet }}</code></pre>
            </div>

            <div class="grid gap-3 text-xs sm:grid-cols-2">
              <div class="rounded-md border border-solid border-border p-3">
                <div class="font-medium text-muted-foreground">{{ dict.dialog.hashLabel }}</div>
                <div class="mt-1 font-mono break-all text-foreground">{{ icon.geometryHash }}</div>
                <div v-if="icon.aliases.length > 0" class="mt-2">
                  <span class="font-medium text-muted-foreground">
                    {{ dict.dialog.aliasLabel }}:
                  </span>
                  <span class="font-mono text-foreground">{{ icon.aliases.join(', ') }}</span>
                </div>
              </div>

              <div class="rounded-md border border-solid border-border p-3">
                <div class="font-medium text-muted-foreground">{{ dict.dialog.partsLabel }}</div>
                <ul class="m-0 mt-1 list-none space-y-1 p-0">
                  <li
                    v-for="[partName, meta] in partEntries"
                    :key="partName"
                    class="flex items-baseline justify-between gap-2"
                  >
                    <span class="font-mono text-foreground">{{ partName }}</span>
                    <span class="text-muted-foreground">[{{ meta.index }}] {{ meta.tag }}</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div
            v-show="activeTab === 'svg'"
            :id="`${tabBaseId}-panel-svg`"
            role="tabpanel"
            :aria-labelledby="`${tabBaseId}-tab-svg`"
            class="space-y-2"
          >
            <div class="flex justify-end">
              <CopyButton
                :text="icon.svg"
                :label="dict.dialog.copySvg"
                :copied-label="dict.dialog.copied"
                :error-label="dict.dialog.copyError"
              />
            </div>
            <pre
              class="m-0 max-h-72 overflow-auto rounded-md border border-solid border-border bg-muted/50 p-3 font-mono text-xs text-foreground"
            ><code>{{ icon.svg }}</code></pre>
          </div>

          <div
            v-show="activeTab === 'recipe'"
            :id="`${tabBaseId}-panel-recipe`"
            role="tabpanel"
            :aria-labelledby="`${tabBaseId}-tab-recipe`"
            class="space-y-2"
          >
            <div class="flex justify-end">
              <CopyButton
                :text="recipeJson"
                :label="dict.dialog.copyRecipe"
                :copied-label="dict.dialog.copied"
                :error-label="dict.dialog.copyError"
              />
            </div>
            <pre
              class="m-0 max-h-72 overflow-auto rounded-md border border-solid border-border bg-muted/50 p-3 font-mono text-xs text-foreground"
            ><code>{{ recipeJson }}</code></pre>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
