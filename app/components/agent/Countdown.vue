<script setup lang="ts">
import type { AgentNode } from '#shared/types/agentView'

// Time left until `to`, on the dashboard's minute tick
const props = defineProps<{ node: Extract<AgentNode, { type: 'countdown' }> }>()

const { fill } = useAgentBindings()
const { now } = useDateTime()

const MINUTE = 60_000
const parts = computed(() => {
  const left = Math.max(0, Date.parse(fill(props.node.to)) - now.value)
  const days = Math.floor(left / (1440 * MINUTE))
  const hours = Math.floor(left / (60 * MINUTE)) % 24
  const minutes = Math.floor(left / MINUTE) % 60
  return days > 0
    ? [{ value: days, unit: days === 1 ? 'day' : 'days' }, { value: hours, unit: 'h' }]
    : [{ value: hours, unit: 'h' }, { value: minutes, unit: 'min' }]
})
</script>

<template>
  <div class="agent-countdown">
    <span class="agent-countdown__value">
      <span v-for="part in parts" :key="part.unit" class="agent-countdown__part">
        {{ part.value }}<span class="agent-countdown__unit">{{ part.unit }}</span>
      </span>
    </span>
    <span class="agent-countdown__label">{{ fill(node.label) }}</span>
  </div>
</template>

<style scoped>
.agent-countdown {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}
.agent-countdown__value {
  display: flex;
  gap: 0.6rem;
  font-family: var(--font-display);
  font-weight: var(--display-weight);
  font-size: 2.6rem;
  line-height: 1;
  color: var(--ink-100);
  font-variant-numeric: tabular-nums;
}
.agent-countdown__unit {
  margin-left: 0.1em;
  font-size: 0.45em;
  color: var(--ink-50);
}
.agent-countdown__label {
  color: var(--ink-60);
}
</style>
