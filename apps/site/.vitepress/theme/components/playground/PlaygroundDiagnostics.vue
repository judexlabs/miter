<script setup lang="ts">
import type { Diagnostic } from '@judexlabs/miter-core/diagnostics';
import { ArrowUpRight, CheckCircle2, ChevronDown } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import type { PlaygroundDictionary } from '@/i18n/dictionaries/playground';
import type { Locale } from '@/i18n/locales';
import type { PlaygroundRenderedResult, PlaygroundStaticResult } from '@/lib/playground-engine';
import { getRuleDocHref } from '@/lib/playground-sandbox';

const props = defineProps<{
  locale: Locale;
  dict: PlaygroundDictionary;
  staticResult: PlaygroundStaticResult;
  renderedResult: PlaygroundRenderedResult;
  selectedKey: string | null;
}>();

const emit = defineEmits<{
  selectDiagnostic: [diag: Diagnostic, key: string];
}>();

const expandedKey = ref<string | null>(null);

function makeDiagKey(diag: Diagnostic, index: number): string {
  return `${diag.ruleId}-${diag.location.line}-${diag.location.column}-${index}`;
}

const combined = computed(() => [
  ...props.staticResult.diagnostics,
  ...props.renderedResult.diagnostics,
]);

const errorCount = computed(() => combined.value.filter((d) => d.severity === 'error').length);
const warningCount = computed(() => combined.value.filter((d) => d.severity === 'warn').length);
const hasFatal = computed(() => props.staticResult.fatal !== null);

const statusTone = computed(() => {
  if (hasFatal.value || errorCount.value > 0) {
    return 'border-destructive/40 bg-destructive/10 text-destructive';
  }
  if (warningCount.value > 0) {
    return 'border-warning/35 bg-warning/10 text-warning';
  }
  return 'border-success/35 bg-success/10 text-success';
});

const statusLabel = computed(() => {
  if (hasFatal.value) return props.dict.diagnostics.fatal;
  if (errorCount.value > 0) return props.dict.diagnostics.fail;
  return props.dict.diagnostics.pass;
});

const rulesSummary = computed(() =>
  props.dict.diagnostics.rulesCheckedTemplate
    .replace('{staticCount}', String(props.staticResult.staticRulesChecked))
    .replace('{renderedCount}', String(props.renderedResult.ranRuleIds.length)),
);

const probeSummary = computed(() => {
  const vb = props.renderedResult.probe?.viewBox;
  const viewBoxText = vb ? `${vb.x} ${vb.y} ${vb.width} ${vb.height}` : 'none';
  return props.dict.diagnostics.probeMetaTemplate
    .replace('{elements}', String(props.renderedResult.probe?.elements.length ?? 0))
    .replace('{viewBox}', viewBoxText);
});

function toggleExpand(key: string): void {
  expandedKey.value = expandedKey.value === key ? null : key;
}
</script>

<template>
  <div class="flex flex-col overflow-hidden rounded-xl border border-solid border-border bg-card">
    <div
      class="flex flex-wrap items-center justify-between gap-2 border-b border-solid border-border bg-muted/30 px-3.5 py-2.5"
    >
      <div class="flex flex-wrap items-center gap-2">
        <span
          :class="[
            'inline-flex items-center rounded-full border border-solid px-2 py-0.5 font-mono text-xs font-semibold',
            statusTone,
          ]"
        >
          {{ statusLabel }}
        </span>
        <span class="font-mono text-xs text-foreground tabular-nums">
          {{ errorCount }} {{ dict.diagnostics.errors }} · {{ warningCount }}
          {{ dict.diagnostics.warnings }}
        </span>
        <span
          class="inline-flex items-center rounded-full border border-solid border-border bg-secondary px-2 py-0.5 font-mono text-[0.6875rem] text-secondary-foreground"
        >
          {{ dict.diagnostics.profilePrefix }}={{ staticResult.profile }} ({{
            staticResult.profileSource
          }})
        </span>
      </div>

      <div
        class="flex flex-wrap items-center gap-3 font-mono text-[0.6875rem] text-muted-foreground tabular-nums"
      >
        <span>{{ rulesSummary }}</span>
        <span>{{ probeSummary }}</span>
      </div>
    </div>

    <div class="max-h-96 overflow-y-auto p-3">
      <div
        v-if="hasFatal && staticResult.fatal"
        role="alert"
        class="rounded-lg border border-solid border-destructive/40 bg-destructive/10 p-3.5 text-xs text-destructive"
      >
        <div class="font-mono font-semibold">{{ staticResult.fatal.code }}</div>
        <p class="m-0 mt-1 leading-relaxed">{{ staticResult.fatal.message }}</p>
      </div>

      <div
        v-else-if="combined.length === 0"
        class="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border py-8 text-center"
      >
        <CheckCircle2 class="size-6 text-success" aria-hidden="true" />
        <div class="text-sm font-medium text-foreground">{{ dict.diagnostics.emptyTitle }}</div>
        <p class="m-0 max-w-md text-xs text-muted-foreground">{{ dict.diagnostics.emptyBody }}</p>
      </div>

      <ul v-else class="m-0 list-none space-y-2 p-0">
        <li
          v-for="(diag, index) in combined"
          :key="makeDiagKey(diag, index)"
          :class="[
            'rounded-lg border border-solid p-3 transition-colors',
            selectedKey === makeDiagKey(diag, index)
              ? 'border-ring bg-muted/40'
              : 'border-border bg-background hover:bg-muted/20',
          ]"
        >
          <div class="flex flex-wrap items-start justify-between gap-2">
            <button
              type="button"
              class="flex min-w-0 flex-1 cursor-pointer flex-col items-start gap-1 border-0 bg-transparent p-0 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              @click="emit('selectDiagnostic', diag, makeDiagKey(diag, index))"
            >
              <div class="flex flex-wrap items-center gap-1.5">
                <span
                  :class="[
                    'inline-flex items-center rounded-full border border-solid px-1.5 py-0.5 font-mono text-[0.625rem] font-medium uppercase',
                    diag.severity === 'error'
                      ? 'border-destructive/40 bg-destructive/10 text-destructive'
                      : 'border-border bg-transparent text-foreground',
                  ]"
                >
                  {{ diag.severity }}
                </span>
                <span class="font-mono text-xs font-medium text-foreground">{{ diag.ruleId }}</span>
                <span class="font-mono text-[0.6875rem] text-muted-foreground tabular-nums">
                  {{ diag.location.line }}:{{ diag.location.column
                  }}{{ diag.location.selector ? ` · ${diag.location.selector}` : '' }}
                </span>
                <span
                  v-if="diag.autofixable"
                  class="inline-flex items-center rounded-full border border-solid border-border bg-secondary px-1.5 py-0.5 text-[0.625rem] text-secondary-foreground"
                >
                  {{ dict.diagnostics.autofixable }}
                </span>
              </div>
              <p class="m-0 text-xs leading-relaxed text-muted-foreground">{{ diag.summary }}</p>
            </button>

            <div class="flex shrink-0 items-center gap-1">
              <a
                :href="getRuleDocHref(diag.ruleId, locale)"
                class="inline-flex items-center gap-0.5 rounded px-1.5 py-1 font-mono text-[0.6875rem] text-muted-foreground no-underline hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span>{{ dict.diagnostics.docLink }}</span>
                <ArrowUpRight class="size-3" aria-hidden="true" />
              </a>
              <button
                type="button"
                :aria-expanded="expandedKey === makeDiagKey(diag, index) ? 'true' : 'false'"
                :aria-label="diag.why"
                class="inline-flex size-6 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                @click="toggleExpand(makeDiagKey(diag, index))"
              >
                <ChevronDown
                  :class="[
                    'size-3.5 transition-transform',
                    expandedKey === makeDiagKey(diag, index) ? 'rotate-180' : '',
                  ]"
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          <div
            v-if="expandedKey === makeDiagKey(diag, index)"
            class="mt-2.5 space-y-1.5 border-t border-solid border-border pt-2.5 text-xs leading-relaxed text-muted-foreground"
          >
            <div>
              <strong class="font-medium text-foreground">{{ dict.diagnostics.whyLabel }}: </strong>
              {{ diag.why }}
            </div>
            <div>
              <strong class="font-medium text-foreground">{{ dict.diagnostics.fixLabel }}: </strong>
              {{ diag.fix }}
            </div>
          </div>
        </li>
      </ul>
    </div>
  </div>
</template>
