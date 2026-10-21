<script setup lang="ts">
import type { TokenSegment } from '~/composables/useSummaryParser'

// Inline emphasis for the "highlights" style: coloured text with a faint
// underline, so the item stays part of the sentence. No icon or date label —
// the surrounding prose already says when.
defineProps<{ segment: TokenSegment }>()
</script>

<template>
  <span class="summary-highlight" :class="`tone-${segment.type}`">{{ segment.content }}</span>
</template>

<style scoped>
.summary-highlight {
  color: var(--tone);
  font-weight: 500;
  text-decoration: underline;
  text-decoration-color: var(--tone-edge);
  text-decoration-thickness: 1.5px;
  text-underline-offset: 0.3em;
}

/* FYIs are background info: colour only, no underline */
.tone-fyi {
  text-decoration: none;
}
</style>
