<script setup lang="ts">
import type { AgentNode } from '#shared/types/agentView'

// A labelled bar. `value` may be a binding ("{{data.parcel.step}}")
const props = defineProps<{ node: Extract<AgentNode, { type: 'progress' }> }>()

const { fill } = useAgentBindings()
const fraction = computed(() => {
  const value = Number(typeof props.node.value === 'string' ? fill(props.node.value) : props.node.value)
  const max = props.node.max ?? 100
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value / max)) : 0
})
</script>

<template>
  <div class="agent-progress">
    <span class="agent-progress__label">
      {{ fill(node.label) }}
      <span v-if="node.detail" class="agent-progress__detail">{{ fill(node.detail) }}</span>
    </span>
    <span class="agent-progress__track">
      <span class="agent-progress__fill" :style="{ transform: `scaleX(${fraction})` }" />
    </span>
  </div>
</template>

<style scoped>
.agent-progress {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.agent-progress__label {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  color: var(--ink-90);
}
.agent-progress__detail {
  color: var(--ink-50);
}
.agent-progress__track {
  height: 0.5rem;
  border-radius: var(--radius-pill);
  background: var(--level-track);
  overflow: hidden;
}
/* Transform only, so a data update animates without layout */
.agent-progress__fill {
  display: block;
  height: 100%;
  background: var(--accent);
  transform-origin: left;
  transition: transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1);
}
</style>
