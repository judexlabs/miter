<script setup lang="ts">
import { computed } from 'vue';
import { resolveProductVersion } from '../../../src/lib/upstream-markdown.ts';

const props = defineProps<{
  product: 'miter';
}>();

const version = computed(() => resolveProductVersion(props.product));
</script>

<template>
  <span class="judex-tabular">{{ version }}</span>
</template>
