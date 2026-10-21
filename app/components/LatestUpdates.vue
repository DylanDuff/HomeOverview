<script setup lang="ts">
import { parseSummary } from '~/composables/useSummaryParser'

const { data, pending, error } = storeToRefs(useUpdatesStore())

const segments = computed(() => data.value?.output ? parseSummary(data.value.output) : [])
</script>

<template>
  <div class="overview-pane_group">
    <div class="divider-label">
      <AppIcon name="document-text" :size="13" />
      Latest Updates
    </div>
    <p v-if="pending">Loading…</p>
    <p v-else-if="error || !data">Failed to load updates.</p>
    <p v-else class="summary-text">
      <template v-for="(seg, i) in segments" :key="i">
        <template v-if="seg.type === 'text'">{{ seg.content }}</template>
        <SummaryChip v-else :segment="seg" />
      </template>
    </p>
  </div>
</template>
