<script setup lang="ts">
import type { AgentNode } from '#shared/types/agentView'

// Steps in order (a delivery, a recipe, a trip), the current one marked.
// direction row lays them across (a stretch of days), stacking each step's
// time under its title
const props = defineProps<{ node: Extract<AgentNode, { type: 'timeline' }> }>()

const { fill, rows } = useAgentBindings()
const items = computed(() => rows(props.node.items))
</script>

<template>
  <ol class="agent-timeline" :class="{ 'agent-timeline--row': node.direction === 'row' }">
    <li
      v-for="(item, index) in items"
      :key="index"
      class="agent-timeline__step"
      :class="`agent-timeline__step--${item.state ?? 'upcoming'}`"
    >
      <span class="agent-timeline__dot" />
      <span class="agent-timeline__text">
        <span class="agent-timeline__title">{{ fill(item.title) }}</span>
        <span v-if="item.detail" class="agent-timeline__detail">{{ fill(item.detail) }}</span>
      </span>
      <span v-if="item.time" class="agent-timeline__time">{{ fill(item.time) }}</span>
    </li>
  </ol>
</template>

<style scoped>
.agent-timeline {
  margin: 0;
  padding: 0;
  list-style: none;
}
.agent-timeline__step {
  position: relative;
  display: flex;
  gap: 0.9rem;
  padding: 0 0 1rem;
}
/* The rail between dots */
.agent-timeline__step:not(:last-child)::before {
  content: "";
  position: absolute;
  left: 0.42rem;
  top: 1.1rem;
  bottom: 0;
  width: 2px;
  background: var(--ink-20);
}
.agent-timeline__step--done:not(:last-child)::before {
  background: var(--accent);
}
.agent-timeline__dot {
  flex: 0 0 0.9rem;
  height: 0.9rem;
  margin-top: 0.25rem;
  border-radius: var(--radius-round);
  border: 2px solid var(--ink-30);
}
.agent-timeline__step--done .agent-timeline__dot {
  background: var(--accent);
  border-color: var(--accent);
}
.agent-timeline__step--current .agent-timeline__dot {
  border-color: var(--accent);
  box-shadow: 0 0 0 4px rgba(var(--accent-rgb), 0.25);
}
.agent-timeline__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}
.agent-timeline__title {
  color: var(--ink-60);
}
.agent-timeline__step--current .agent-timeline__title {
  color: var(--ink-100);
  font-weight: 500;
}
.agent-timeline__detail {
  color: var(--ink-50);
  font-size: 0.875rem;
}
.agent-timeline__time {
  color: var(--ink-50);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* Across: dots on one rail, text under each. Phones keep the column */
@container (width >= 40rem) {
  .agent-timeline--row {
    display: flex;
  }
  .agent-timeline--row .agent-timeline__step {
    flex: 1;
    flex-direction: column;
    gap: 0.6rem;
    min-width: 0;
    padding: 0 0.75rem 0 0;
  }
  .agent-timeline--row .agent-timeline__step:not(:last-child)::before {
    left: 1.1rem;
    right: 0;
    top: 0.67rem;
    bottom: auto;
    width: auto;
    height: 2px;
  }
  .agent-timeline--row .agent-timeline__dot {
    flex: none;
    width: 0.9rem;
    margin-top: 0.22rem;
  }
  .agent-timeline--row .agent-timeline__time {
    order: 1;
    white-space: normal;
    font-size: 0.8rem;
  }
  .agent-timeline--row .agent-timeline__text {
    order: 2;
  }
}
</style>
