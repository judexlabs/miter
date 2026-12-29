<script setup lang="ts">
import type { MotionArchetype } from '@judexlabs/miter-motion';
import { ArrowRight, RotateCcw, Search } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import { LUCIDE_MANIFEST, type SiteLucideIcon } from '@/data/lucide-icons';
import { getIconsDictionary } from '@/i18n/dictionaries/icons';
import type { Locale } from '@/i18n/locales';
import { toDocsPath } from '@/i18n/urls';
import SvgMotionPlayground from '../playground/SvgMotionPlayground.vue';
import IconDetailDialog from './IconDetailDialog.vue';

const ARCHETYPE_ORDER: readonly MotionArchetype[] = [
  'swing',
  'draw',
  'nudge',
  'rotate',
  'pop',
  'semantic',
  'ambient',
];

const props = withDefaults(
  defineProps<{
    locale?: Locale;
  }>(),
  {
    locale: 'en',
  },
);

const dict = computed(() => getIconsDictionary(props.locale));
const query = ref('');
const archetype = ref<MotionArchetype | 'all'>('all');
const replayNonce = ref(0);
const selectedIcon = ref<SiteLucideIcon | null>(null);

const archetypeCounts = computed(() => {
  const counts = new Map<MotionArchetype, number>();
  for (const item of ARCHETYPE_ORDER) {
    counts.set(
      item,
      LUCIDE_MANIFEST.icons.filter((icon) => icon.archetype === item).length,
    );
  }
  return counts;
});

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  return LUCIDE_MANIFEST.icons.filter((icon) => {
    if (archetype.value !== 'all' && icon.archetype !== archetype.value) {
      return false;
    }
    if (!q) return true;
    return (
      icon.name.toLowerCase().includes(q) ||
      icon.aliases.some((alias) => alias.toLowerCase().includes(q)) ||
      icon.description.toLowerCase().includes(q)
    );
  });
});

const statsLabel = computed(() =>
  dict.value.statsTemplate
    .replace('{lucideVersion}', LUCIDE_MANIFEST.lucideVersion)
    .replace('{count}', String(LUCIDE_MANIFEST.count)),
);

const docsHref = computed(() => toDocsPath('icon-motion', props.locale));
</script>

<template>
  <div class="mx-auto w-full max-w-6xl space-y-10 px-4 py-10 sm:px-6 sm:py-14">
    <section class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span
          class="inline-flex items-center rounded-full border border-solid border-border bg-transparent px-2.5 py-0.5 font-mono text-xs font-normal text-foreground"
        >
          {{ statsLabel }}
        </span>
        <a
          :href="docsHref"
          class="inline-flex h-7 items-center gap-1.5 rounded-md border border-solid border-transparent bg-transparent px-2.5 text-xs font-medium text-muted-foreground no-underline transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span>{{ dict.docsLink }}</span>
          <ArrowRight class="size-3.5" aria-hidden="true" />
        </a>
      </div>

      <h1 class="m-0 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
        {{ dict.title }}
      </h1>
      <p class="m-0 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
        {{ dict.subtitle }}
      </p>
    </section>

    <section class="space-y-5" :aria-label="dict.title">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div class="relative w-full sm:max-w-sm">
          <Search
            class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            v-model="query"
            type="search"
            :placeholder="dict.searchPlaceholder"
            :aria-label="dict.searchAria"
            class="flex h-8 w-full rounded-md border border-solid border-input bg-background pr-3 pl-8 text-xs text-foreground shadow-xs placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          />
        </div>

        <button
          type="button"
          class="inline-flex h-7 cursor-pointer items-center justify-center gap-1.5 self-start rounded-md border border-solid border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:self-auto"
          @click="replayNonce += 1"
        >
          <RotateCcw class="size-3.5" aria-hidden="true" />
          <span>{{ dict.replayAll }}</span>
        </button>
      </div>

      <div class="flex flex-wrap gap-1.5">
        <button
          type="button"
          :aria-pressed="archetype === 'all' ? 'true' : 'false'"
          :class="[
            'inline-flex h-6 cursor-pointer items-center rounded-md border border-solid px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            archetype === 'all'
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-background text-foreground hover:bg-muted',
          ]"
          @click="archetype = 'all'"
        >
          {{ dict.allArchetypes }} ({{ LUCIDE_MANIFEST.count }})
        </button>
        <button
          v-for="item in ARCHETYPE_ORDER"
          :key="item"
          type="button"
          :aria-pressed="archetype === item ? 'true' : 'false'"
          :class="[
            'inline-flex h-6 cursor-pointer items-center rounded-md border border-solid px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            archetype === item
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-background text-foreground hover:bg-muted',
          ]"
          @click="archetype = item"
        >
          {{ dict.archetypes[item] }} ({{ archetypeCounts.get(item) ?? 0 }})
        </button>
      </div>

      <div
        v-if="filtered.length === 0"
        class="rounded-lg border border-dashed border-border py-12 text-center text-sm text-muted-foreground"
      >
        {{ dict.emptyState }}
      </div>
      <div v-else class="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
        <button
          v-for="icon in filtered"
          :key="icon.name"
          type="button"
          :title="dict.inspectHint"
          :data-state="replayNonce > 0 ? 'active' : undefined"
          class="miter-trigger group flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-solid border-border bg-card px-2 py-4 text-center text-foreground transition-colors hover:border-ring hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          @click="selectedIcon = icon"
        >
          <span
            :key="replayNonce"
            class="flex size-8 items-center justify-center [&_svg]:size-6"
            v-html="icon.svg"
          />
          <span
            class="max-w-full truncate font-mono text-[0.6875rem] text-muted-foreground group-hover:text-foreground"
          >
            {{ icon.name }}
          </span>
        </button>
      </div>
    </section>

    <SvgMotionPlayground :dict="dict" />

    <IconDetailDialog
      :icon="selectedIcon"
      :locale="locale"
      :dict="dict"
      @close="selectedIcon = null"
    />
  </div>
</template>
