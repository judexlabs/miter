<script setup lang="ts">
import { computed } from 'vue';
import { resolveUpstreamCount } from '../../../src/lib/upstream-markdown.ts';

const props = defineProps<{
  source: 'miter';
  metric:
    | 'rules'
    | 'staticRules'
    | 'renderedRules'
    | 'coreRules'
    | 'motionRules'
    | 'diagramRules'
    | 'autofixRules'
    | 'mcpTools'
    | 'profiles';
}>();

const count = computed(() => resolveUpstreamCount(props.source, props.metric));
</script>

<template>
  <span class="judex-tabular">{{ count }}</span>
</template>
