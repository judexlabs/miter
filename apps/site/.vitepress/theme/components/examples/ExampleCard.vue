<script setup lang="ts">
import { ArrowRight, Code, Moon, Pause, Play, RotateCcw, Sun } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import type { SiteExample } from '@/data/examples';
import { LUCIDE_MANIFEST } from '@/data/lucide-icons';
import type { ExamplesDictionary } from '@/i18n/dictionaries/examples';
import type { Locale } from '@/i18n/locales';
import { toSitePath } from '@/i18n/urls';
import { getRuleDocHref } from '@/lib/playground-sandbox';

const props = defineProps<{
  example: SiteExample;
  locale: Locale;
  dict: ExamplesDictionary;
}>();

const emit = defineEmits<{
  inspectSource: [example: SiteExample];
}>();

const stageTheme = ref<'auto' | 'light' | 'dark'>('auto');
const reducedMotion = ref(false);
const replayNonce = ref(0);

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function formatRuleShort(ruleId: string): string {
  const parts = ruleId.split('/');
  return parts[2] ?? ruleId;
}

const isWide = computed(
  () =>
    props.example.profile === 'diagram' ||
    props.example.profile === 'standalone' ||
    props.example.profile === 'icon',
);

const playgroundHref = computed(
  () =>
    `${toSitePath('/playground', props.locale)}?example=${encodeURIComponent(props.example.slug)}`,
);

const iconsHref = computed(() => toSitePath('/icons', props.locale));

const suiteIcons = computed(() =>
  props.example.lucideIcons
    ? props.example.lucideIcons
        .map((name) => LUCIDE_MANIFEST.icons.find((item) => item.name === name))
        .filter((item) => item !== undefined)
    : [],
);

const stageThemeClass = computed(() => {
  if (stageTheme.value === 'light') return 'miter-stage-light';
  if (stageTheme.value === 'dark') return 'miter-stage-dark';
  return 'bg-muted/30';
});

const verifiedText = computed(() =>
  props.dict.badges.verifiedTemplate
    .replace('{errors}', String(props.example.metrics.errors))
    .replace('{warnings}', String(props.example.metrics.warnings)),
);
</script>

<template>
  <article
    :class="[
      'flex flex-col overflow-hidden rounded-xl border border-solid border-border bg-card text-card-foreground',
      isWide ? 'lg:col-span-2' : 'lg:col-span-1',
    ]"
  >
    <div
      class="flex flex-wrap items-center justify-between gap-2 border-b border-solid border-border bg-muted/30 px-4 py-2.5"
    >
      <div class="flex flex-wrap items-center gap-2">
        <span
          class="inline-flex items-center rounded-full border border-solid border-border bg-transparent px-2 py-0.5 font-mono text-[0.6875rem] font-medium text-foreground"
        >
          {{ dict.profiles[example.profile] }} · {{ example.profile }}
        </span>
        <span
          v-if="example.dualTheme"
          class="inline-flex items-center rounded-full border border-solid border-border bg-secondary px-2 py-0.5 font-mono text-[0.6875rem] font-medium text-secondary-foreground"
        >
          {{ dict.badges.camoPair }}
        </span>
        <span
          v-if="example.animated"
          class="inline-flex items-center rounded-full border border-solid border-border bg-secondary px-2 py-0.5 font-mono text-[0.6875rem] font-medium text-secondary-foreground"
        >
          {{ dict.badges.animated }}
        </span>
      </div>

      <div class="flex flex-wrap items-center gap-1">
        <div
          role="group"
          :aria-label="dict.controls.themeToggleAria"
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
            <span class="sr-only sm:not-sr-only">{{ dict.controls.light }}</span>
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
            <span class="sr-only sm:not-sr-only">{{ dict.controls.dark }}</span>
          </button>
        </div>

        <template v-if="example.animated">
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
            <span>{{ dict.controls.reducedMotion }}</span>
          </button>
          <button
            type="button"
            class="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-solid border-border bg-background px-2 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            @click="replayNonce += 1"
          >
            <RotateCcw class="size-3" aria-hidden="true" />
            <span>{{ dict.controls.replay }}</span>
          </button>
        </template>
      </div>
    </div>

    <div
      :class="[
        'relative flex min-h-56 items-center justify-center border-b border-solid border-border p-5 sm:p-8',
        stageThemeClass,
        reducedMotion ? 'miter-reduced-motion' : '',
      ]"
    >
      <div v-if="suiteIcons.length > 0" class="flex w-full flex-col gap-6">
        <div class="space-y-2">
          <div class="font-mono text-[0.6875rem] text-muted-foreground">
            {{ dict.iconSuite.toolbarLabel }}
          </div>
          <div
            class="inline-flex flex-wrap items-center gap-2 rounded-lg border border-solid border-border bg-card px-3 py-2 shadow-xs"
          >
            <span
              v-for="icon in suiteIcons"
              :key="`${icon.name}-tb-${replayNonce}`"
              :data-state="replayNonce > 0 ? 'active' : undefined"
              :title="icon.name"
              class="miter-trigger inline-flex size-8 items-center justify-center rounded-md text-foreground hover:bg-muted [&_svg]:size-5"
              v-html="icon.svg"
            />
          </div>
        </div>

        <div class="space-y-2">
          <div class="font-mono text-[0.6875rem] text-muted-foreground">
            {{ dict.iconSuite.magnifiedLabel }}
          </div>
          <div class="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
            <div
              v-for="icon in suiteIcons"
              :key="`${icon.name}-lg-${replayNonce}`"
              :data-state="replayNonce > 0 ? 'active' : undefined"
              class="miter-trigger flex flex-col items-center justify-center gap-2 rounded-lg border border-solid border-border bg-card px-2 py-4 text-foreground"
            >
              <span
                class="flex size-10 items-center justify-center [&_svg]:size-9"
                v-html="icon.svg"
              />
              <span class="font-mono text-[0.6875rem] whitespace-nowrap text-muted-foreground">
                {{ icon.name }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div
        v-else-if="example.dualTheme && example.darkSvg"
        :key="`dual-${replayNonce}`"
        class="w-full max-w-5xl [&_svg]:h-auto [&_svg]:w-full"
      >
        <span v-if="stageTheme === 'light'" data-variant="light" v-html="example.svg" />
        <span v-else-if="stageTheme === 'dark'" data-variant="dark" v-html="example.darkSvg" />
        <template v-else>
          <span data-variant="light" class="miter-dual-light" v-html="example.svg" />
          <span data-variant="dark" class="miter-dual-dark" v-html="example.darkSvg" />
        </template>
      </div>

      <div
        v-else
        :key="`single-${replayNonce}`"
        class="w-full max-w-5xl [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:w-full"
        v-html="example.svg"
      />
    </div>

    <div class="flex flex-1 flex-col gap-4 p-5">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="max-w-2xl space-y-1.5">
          <h2 class="m-0 text-lg font-semibold tracking-tight text-foreground">
            {{ example.title[locale] }}
          </h2>
          <p class="m-0 text-sm leading-relaxed text-muted-foreground">
            {{ example.summary[locale] }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 font-mono text-[0.6875rem]">
          <span
            class="inline-flex items-center rounded-full border border-solid border-success/35 bg-success/10 px-2 py-0.5 font-medium text-success"
          >
            {{ verifiedText }}
          </span>
          <span
            v-if="example.metrics.chromeVerified"
            class="inline-flex items-center rounded-full border border-solid border-border bg-transparent px-2 py-0.5 font-medium text-muted-foreground"
          >
            {{ dict.badges.chromeVerified }}
          </span>
        </div>
      </div>

      <p
        class="m-0 rounded-lg border border-solid border-border bg-muted/30 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground"
      >
        <strong class="font-medium text-foreground">{{ dict.meta.craftNote }}: </strong>
        {{ example.craftNotes[locale] }}
      </p>

      <div
        class="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[0.6875rem] text-muted-foreground tabular-nums"
      >
        <span>
          {{ dict.meta.viewBox }}: <strong class="text-foreground">{{ example.viewBox }}</strong>
        </span>
        <span>
          {{ dict.meta.primitives }}:
          <strong class="text-foreground">{{ example.metrics.primitiveCount }}</strong>
        </span>
        <span>
          {{ dict.meta.size }}:
          <strong class="text-foreground">{{ formatByteSize(example.metrics.byteSize) }}</strong>
        </span>
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        <span class="mr-1 text-xs font-medium text-muted-foreground">
          {{ dict.meta.rulesLabel }}:
        </span>
        <a
          v-for="ruleId in example.highlightRules"
          :key="ruleId"
          :href="getRuleDocHref(ruleId, locale)"
          class="rounded border border-solid border-border bg-background px-2 py-0.5 font-mono text-[0.6875rem] text-foreground no-underline transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {{ formatRuleShort(ruleId) }}
        </a>
      </div>

      <div
        class="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-solid border-border pt-4"
      >
        <div class="flex flex-wrap items-center gap-2">
          <a
            :href="playgroundHref"
            class="inline-flex h-7 items-center gap-1.5 rounded-md border border-solid border-primary bg-primary px-2.5 text-xs font-medium text-primary-foreground no-underline transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span>{{ dict.actions.openInPlayground }}</span>
            <ArrowRight class="size-3.5" aria-hidden="true" />
          </a>
          <button
            type="button"
            class="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-solid border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            @click="emit('inspectSource', example)"
          >
            <Code class="size-3.5" aria-hidden="true" />
            <span>{{ dict.actions.viewSource }}</span>
          </button>
        </div>

        <a
          v-if="suiteIcons.length > 0"
          :href="iconsHref"
          class="inline-flex h-7 items-center gap-1.5 rounded-md border border-solid border-transparent bg-transparent px-2.5 text-xs font-medium text-muted-foreground no-underline transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span>{{ dict.actions.exploreIcons }}</span>
          <ArrowRight class="size-3.5" aria-hidden="true" />
        </a>
      </div>
    </div>
  </article>
</template>
