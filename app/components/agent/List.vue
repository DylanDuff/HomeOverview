<script setup lang="ts">
import type { AgentNode } from '#shared/types/agentView'
import type { SolarIconName } from '~/utils/solarIcons'

// Rows of the agent's own content: title, optional detail and a
// right-aligned meta (a time, a price)
const props = defineProps<{ node: Extract<AgentNode, { type: 'list' }> }>()

const { fill, rows } = useAgentBindings()
const items = computed(() => rows(props.node.items).slice(0, props.node.limit))
</script>

<template>
  <component :is="node.numbered ? 'ol' : 'ul'" class="agent-list">
    <li v-for="(item, index) in items" :key="index" class="agent-list__row">
      <span v-if="node.numbered" class="agent-list__number">{{ index + 1 }}</span>
      <AppIcon v-else-if="item.icon" :name="item.icon as SolarIconName" :size="20" class="agent-list__icon" />
      <span class="agent-list__text">
        <span class="agent-list__title">{{ fill(item.title) }}</span>
        <span v-if="item.detail" class="agent-list__detail">{{ fill(item.detail) }}</span>
      </span>
      <span v-if="item.meta" class="agent-list__meta">{{ fill(item.meta) }}</span>
    </li>
  </component>
</template>

<style scoped>
.agent-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.agent-list__row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.6rem 0;
  border-bottom: var(--rule-width) solid var(--rule);
}
.agent-list__row:last-child {
  border-bottom: 0;
}
.agent-list__number {
  flex: 0 0 1.5rem;
  color: var(--ink-50);
  font-variant-numeric: tabular-nums;
}
.agent-list__icon {
  color: var(--ink-50);
}
.agent-list__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}
.agent-list__title {
  color: var(--ink-90);
}
.agent-list__detail {
  color: var(--ink-50);
  font-size: 0.875rem;
}
.agent-list__meta {
  color: var(--ink-60);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
</style>
