<script setup lang="ts">
import { SUMMARY_ICONS, relativeDayLabel, type TokenSegment } from '~/composables/useSummaryParser'

defineProps<{ segment: TokenSegment }>()
</script>

<template>
  <span class="summary-chip" :class="`tone-${segment.type}`">
    <AppIcon :name="SUMMARY_ICONS[segment.type]" :size="11" />
    <span>{{ segment.content }}</span>
    <span v-if="segment.date" class="chip-date">{{ relativeDayLabel(segment.date) }}</span>
  </span>
</template>
