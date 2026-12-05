<script setup lang="ts">
import type { TodoList } from '~/stores/todos'

// The side panel's Lists page: every HA to-do list as a headed checklist.
// Tap a row to tick it (it strikes through and leaves after a moment; a
// second tap in that time undoes it). Long press for Rename / Delete
// (TodoActions). Each list ends in its own add row.
const todosStore = useTodosStore()
const { lists, pending } = storeToRefs(todosStore)
const { addItem, completeItem } = todosStore
const { now } = useDateTime()

const LEAVE_DELAY_MS = 1500

// uid → pending completion; the item stays (struck) until it fires
const leaving = ref(new Map<string, { entityId: string, timer: ReturnType<typeof setTimeout> }>())

function complete(uid: string) {
  const entry = leaving.value.get(uid)
  if (!entry) return
  clearTimeout(entry.timer)
  leaving.value.delete(uid)
  completeItem(entry.entityId, uid)
}

function toggleTick(entityId: string, uid: string) {
  const entry = leaving.value.get(uid)
  if (entry) {
    clearTimeout(entry.timer)
    leaving.value.delete(uid)
    return
  }
  leaving.value.set(uid, { entityId, timer: setTimeout(() => complete(uid), LEAVE_DELAY_MS) })
}

// Leaving the page (or a reload) mustn't drop a tick
onBeforeUnmount(() => [...leaving.value.keys()].forEach(complete))

function openItems(list: TodoList) {
  return byDueDate(list.items.filter(item => item.status === 'needs_action'))
}

function openCount(list: TodoList) {
  return list.items.filter(item => item.status === 'needs_action' && !leaving.value.has(item.uid)).length
}

// Menu keys are "entityId uid": entity ids never hold a space
const { openKey, press } = useLongPressMenu<string>((key) => {
  const [entityId, uid] = key.split(' ') as [string, string]
  toggleTick(entityId, uid)
})
const menu = computed(() => {
  if (!openKey.value) return null
  const [entityId, uid] = openKey.value.split(' ')
  const list = lists.value?.find(l => l.entityId === entityId)
  const item = list?.items.find(i => i.uid === uid && i.status === 'needs_action')
  return list && item ? { list, item } : null
})
</script>

<template>
  <div class="todo-lists">
    <div v-if="pending && !lists" class="todo-skeleton" />

    <template v-else-if="lists">
      <section v-for="list in lists" :key="list.entityId" class="todo-list">
        <h3 class="todo-list__header">
          <span class="todo-list__name">{{ list.name }}</span>
          <span class="todo-list__count">{{ openCount(list) }}</span>
        </h3>
        <ul class="todo-list__items">
          <TodoRow
            v-for="item in openItems(list)"
            :key="item.uid"
            :item="item"
            :now="now"
            :ticked="leaving.has(item.uid)"
            v-on="press(`${list.entityId} ${item.uid}`)"
          />
        </ul>
        <TodoAddRow :list-name="list.name" @add="addItem(list.entityId, $event)" />
      </section>
      <p class="todo-lists__hint">Long press an item to rename or delete it</p>
    </template>
  </div>

  <!-- Teleported so the overlay isn't clipped by the side panel -->
  <Teleport to="body">
    <Transition name="control-overlay">
      <TodoActions v-if="menu" :list="menu.list" :item="menu.item" @close="openKey = null" />
    </Transition>
  </Teleport>
</template>

<style scoped>
.todo-lists {
  display: flex;
  flex-direction: column;
  gap: 1.4rem;
}

.todo-skeleton {
  height: 80px;
  border-radius: var(--radius-sm);
  background: var(--ink-10);
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

.todo-list {
  display: flex;
  flex-direction: column;
}

.todo-list__header {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  margin: 0;
  padding: 0.25rem 0.1rem 0.5rem;
  border-bottom: 1px solid var(--ink-10);
  font-size: var(--text-sm);
  font-weight: 600;
}

.todo-list__name {
  flex: 1;
  color: var(--ink-80);
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.todo-list__count {
  color: var(--ink-40);
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}

.todo-list__items {
  list-style: none;
  padding: 0;
  margin: 0;
}

.todo-lists__hint {
  margin: -0.4rem 0 0;
  font-size: var(--text-xs);
  color: var(--ink-40);
  text-align: center;
}
</style>
