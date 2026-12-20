<script setup lang="ts">
import type { AgentNode } from '#shared/types/agentView'
import { findList } from '#shared/utils/agentData'

// Open items of one to-do list, rows as on the Lists page. Tap ticks an
// item off (no undo here; the Lists page keeps the full interaction).
const props = defineProps<{ node: Extract<AgentNode, { type: 'todoList' }> }>()

const todos = useTodosStore()
const { now } = useDateTime()
const list = computed(() => findList(todos.lists ?? [], props.node.list))
const items = computed(() => (list.value?.items ?? [])
  .filter(item => item.status === 'needs_action')
  .slice(0, props.node.limit ?? 8))
</script>

<template>
  <section v-if="list" class="agent-todos">
    <h3 class="agent-todos__title">{{ node.title ?? list.name }}</h3>
    <ul class="agent-todos__items">
      <TodoRow
        v-for="item in items"
        :key="item.uid"
        :item="item"
        :now="now"
        :ticked="false"
        @click="todos.completeItem(list!.entityId, item.uid)"
      />
    </ul>
    <p v-if="!items.length" class="agent-todos__empty">Nothing left</p>
  </section>
</template>

<style scoped>
.agent-todos__title {
  margin: 0 0 0.25rem;
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ink-50);
}
.agent-todos__items {
  margin: 0;
  padding: 0;
  list-style: none;
}
.agent-todos__empty {
  margin: 0;
  color: var(--ink-50);
}
</style>
