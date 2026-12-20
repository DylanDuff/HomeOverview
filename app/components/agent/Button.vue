<script setup lang="ts">
import type { AgentNode } from '#shared/types/agentView'
import { replySource } from '#shared/utils/agentData'
import type { SolarIconName } from '~/utils/solarIcons'

// A pill that runs one of the catalogue's household actions
const props = defineProps<{ node: Extract<AgentNode, { type: 'button' }> }>()

const run = useAgentActions()
const { fill, answer } = useAgentBindings()
// A reply button shows once it's been answered
const answered = computed(() => props.node.action.type === 'reply' && answer(replySource(props.node)) !== undefined)
</script>

<template>
  <button class="agent-button" :class="{ 'agent-button--answered': answered }" @click="run(node.action, replySource(node))">
    <AppIcon v-if="answered" name="check" bold :size="18" />
    <AppIcon v-else-if="node.icon" :name="node.icon as SolarIconName" :size="18" />
    {{ fill(node.label) }}
  </button>
</template>

<style scoped>
.agent-button {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 0.45rem;
  padding: 0.7rem 1.1rem;
  border: 1px solid var(--tile-edge);
  border-radius: var(--radius-pill);
  background: var(--tile);
  color: var(--ink-90);
  font: inherit;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s;

  &:active {
    background: var(--selected);
  }
}
.agent-button--answered {
  background: var(--selected);
  color: var(--on-selected);
}
</style>
