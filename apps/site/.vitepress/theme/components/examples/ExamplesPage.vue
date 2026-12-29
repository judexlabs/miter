<script setup lang="ts">
import type { MiterProfile } from '@judexlabs/miter-core/types';
import { ArrowRight } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import { EXAMPLES_MANIFEST, type SiteExample } from '@/data/examples';
import { getExamplesDictionary } from '@/i18n/dictionaries/examples';
import type { Locale } from '@/i18n/locales';
import { toSitePath } from '@/i18n/urls';
import ExampleCard from './ExampleCard.vue';
import ExampleSourceDialog from './ExampleSourceDialog.vue';

const PROFILE_ORDER: readonly MiterProfile[] = ['diagram', 'illustration', 'standalone', 'icon'];

const props = withDefaults(
  defineProps<{
    locale?: Locale;
  }>(),
  {
    locale: 'en',
  },
);

const dict = computed(() => getExamplesDictionary(props.locale));
const selectedProfile = ref<MiterProfile | 'all'>('all');
const sourceExample = ref<SiteExample | null>(null);

const profileCounts = computed(() => {
  const counts = new Map<MiterProfile, number>();
  for (const profile of PROFILE_ORDER) {
    counts.set(
      profile,
      EXAMPLES_MANIFEST.examples.filter((entry) => entry.profile === profile).length,
    );
  }
  return counts;
});

const filtered = computed(() => {
  if (selectedProfile.value === 'all') {
    return EXAMPLES_MANIFEST.examples;
  }
  return EXAMPLES_MANIFEST.examples.filter((entry) => entry.profile === selectedProfile.value);
});

const statsLabel = computed(() =>
  dict.value.statsTemplate.replace('{count}', String(EXAMPLES_MANIFEST.count)),
);

const playgroundHref = computed(() => toSitePath('/playground', props.locale));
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
          :href="playgroundHref"
          class="inline-flex h-7 items-center gap-1.5 rounded-md border border-solid border-border bg-background px-2.5 text-xs font-medium text-foreground no-underline transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span>{{ dict.openPlaygroundCta }}</span>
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

    <section class="space-y-6" :aria-label="dict.title">
      <div class="flex flex-wrap gap-1.5">
        <button
          type="button"
          :aria-pressed="selectedProfile === 'all' ? 'true' : 'false'"
          :class="[
            'inline-flex h-6 cursor-pointer items-center rounded-md border border-solid px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            selectedProfile === 'all'
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-background text-foreground hover:bg-muted',
          ]"
          @click="selectedProfile = 'all'"
        >
          {{ dict.allProfiles }} ({{ EXAMPLES_MANIFEST.count }})
        </button>
        <button
          v-for="profile in PROFILE_ORDER"
          :key="profile"
          type="button"
          :aria-pressed="selectedProfile === profile ? 'true' : 'false'"
          :class="[
            'inline-flex h-6 cursor-pointer items-center rounded-md border border-solid px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            selectedProfile === profile
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-background text-foreground hover:bg-muted',
          ]"
          @click="selectedProfile = profile"
        >
          {{ dict.profiles[profile] }} ({{ profileCounts.get(profile) ?? 0 }})
        </button>
      </div>

      <div
        v-if="filtered.length === 0"
        class="rounded-lg border border-dashed border-border py-12 text-center text-sm text-muted-foreground"
      >
        {{ dict.emptyState }}
      </div>
      <div v-else class="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ExampleCard
          v-for="example in filtered"
          :key="example.slug"
          :example="example"
          :locale="locale"
          :dict="dict"
          @inspect-source="(item) => (sourceExample = item)"
        />
      </div>
    </section>

    <ExampleSourceDialog
      :example="sourceExample"
      :locale="locale"
      :dict="dict"
      @close="sourceExample = null"
    />
  </div>
</template>
