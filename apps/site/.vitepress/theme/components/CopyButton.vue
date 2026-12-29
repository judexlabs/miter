<script setup lang="ts">
import { AlertCircle, Check, Copy } from 'lucide-vue-next';
import { onBeforeUnmount, ref, watch } from 'vue';

type CopyStatus = 'idle' | 'copied' | 'error';

const FEEDBACK_RESET_MS = 2000;

const props = withDefaults(
  defineProps<{
    text: string;
    label?: string;
    copiedLabel?: string;
    errorLabel?: string;
    size?: 'xs' | 'sm';
  }>(),
  {
    label: 'Copy',
    copiedLabel: 'Copied',
    errorLabel: 'Copy failed',
    size: 'sm',
  },
);

const status = ref<CopyStatus>('idle');
const announcement = ref('');
let resetTimer: ReturnType<typeof setTimeout> | null = null;
let announceToggle = false;
let isMounted = true;

function clearResetTimer(): void {
  if (resetTimer !== null) {
    clearTimeout(resetTimer);
    resetTimer = null;
  }
}

function resetState(): void {
  clearResetTimer();
  status.value = 'idle';
  announcement.value = '';
}

watch(
  () => props.text,
  () => {
    resetState();
  },
);

onBeforeUnmount(() => {
  isMounted = false;
  clearResetTimer();
});

function scheduleReset(): void {
  clearResetTimer();
  resetTimer = setTimeout(() => {
    resetTimer = null;
    if (isMounted) {
      status.value = 'idle';
      announcement.value = '';
    }
  }, FEEDBACK_RESET_MS);
}

function announceMessage(message: string): void {
  const suffix = announceToggle ? '\u00A0' : '';
  announceToggle = !announceToggle;
  announcement.value = `${message}${suffix}`;
}

async function handleCopy(): Promise<void> {
  try {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      throw new Error('Clipboard API unavailable');
    }
    await navigator.clipboard.writeText(props.text);
    if (!isMounted) return;
    status.value = 'copied';
    announceMessage(props.copiedLabel);
    scheduleReset();
  } catch {
    if (!isMounted) return;
    status.value = 'error';
    announceMessage(props.errorLabel);
    scheduleReset();
  }
}
</script>

<template>
  <span class="relative inline-flex shrink-0 items-center">
    <button
      type="button"
      :data-copy-status="status"
      :class="[
        'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-solid border-border bg-background font-mono text-xs font-medium whitespace-nowrap text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        size === 'xs' ? 'h-6 px-2' : 'h-7 px-2.5',
      ]"
      @click="handleCopy"
    >
      <Check v-if="status === 'copied'" class="size-3.5 shrink-0" aria-hidden="true" />
      <AlertCircle v-else-if="status === 'error'" class="size-3.5 shrink-0" aria-hidden="true" />
      <Copy v-else class="size-3.5 shrink-0" aria-hidden="true" />
      <span>{{ label }}</span>
    </button>
    <span
      role="status"
      aria-live="polite"
      aria-atomic="true"
      class="pointer-events-none absolute top-full right-0 z-30 mt-1.5"
    >
      <span
        v-if="status !== 'idle'"
        :class="[
          'inline-block rounded-md border border-solid border-border bg-popover px-2 py-0.5 font-mono text-xs whitespace-nowrap shadow-sm select-none',
          status === 'error' ? 'text-destructive' : 'text-popover-foreground',
        ]"
      >
        {{ announcement }}
      </span>
    </span>
  </span>
</template>
