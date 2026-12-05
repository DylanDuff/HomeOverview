<script setup lang="ts">
import type { SummaryPriority } from '#shared/types/summary'

// The detail behind a tapped priority phrase: what, when, context, source
defineProps<{ priority: SummaryPriority }>()
</script>

<template>
  <div class="summary-context">
    <div class="summary-context__head">
      <b>{{ priority.title }}</b>
      <span v-if="priority.when">{{ whenLabel(priority.when) }}</span>
    </div>
    <p>{{ priority.context }}</p>
    <small v-if="priority.source">{{ priority.source }}</small>
  </div>
</template>

<style scoped>
.summary-context {
  max-width: 54rem;
  padding: 1rem 1.15rem;
  border-radius: var(--radius-xl);
  background: var(--tile);
  border: 1px solid var(--tile-edge);
  animation: summary-context-in 0.18s ease-out;
}

.summary-context__head {
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
  font-size: var(--text-lg);

  b {
    font-weight: 500;
    color: var(--ink-100);
  }

  span {
    color: var(--ink-60);
  }
}

p {
  margin: 0.4rem 0 0.35rem;
  font-size: var(--text-lg);
  line-height: 1.5;
  color: var(--ink-80);
}

small {
  font-size: var(--text-xs);
  color: var(--ink-60);
}

@keyframes summary-context-in {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .summary-context {
    animation: none;
  }
}
</style>
