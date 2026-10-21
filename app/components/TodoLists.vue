<script setup lang="ts">
import type { TodoList } from '~/stores/todos'

const todosStore = useTodosStore()
const { lists, pending } = storeToRefs(todosStore)
const { addItem, completeItem, removeItem } = todosStore

const expanded = ref(new Set<string>())
const newItemText = ref<Record<string, string>>({})
const addingTo = ref<string | null>(null)

watch(lists, val => val?.forEach(l => expanded.value.add(l.entityId)), { immediate: true })

function toggle(entityId: string) {
  expanded.value.has(entityId) ? expanded.value.delete(entityId) : expanded.value.add(entityId)
  expanded.value = new Set(expanded.value)
}

function activeItems(list: TodoList) {
  return list.items.filter(i => i.status === 'needs_action')
}

async function handleAdd(entityId: string) {
  const text = newItemText.value[entityId]?.trim()
  if (!text) return
  newItemText.value[entityId] = ''
  addingTo.value = null
  await addItem(entityId, text)
}

function onAddKeydown(e: KeyboardEvent, entityId: string) {
  if (e.key === 'Enter') handleAdd(entityId)
  if (e.key === 'Escape') {
    addingTo.value = null
    newItemText.value[entityId] = ''
  }
}
</script>

<template>
  <div class="todo-lists">
    <template v-if="pending && !lists">
      <div class="todo-skeleton" />
    </template>

    <template v-else-if="lists">
      <div v-for="list in lists" :key="list.entityId" class="todo-list">
        <button class="todo-list__header" @click="toggle(list.entityId)">
          <AppIcon :name="expanded.has(list.entityId) ? 'alt-arrow-down' : 'alt-arrow-right'" :size="16" class="todo-list__caret" />
          <span class="todo-list__name">{{ list.name }}</span>
          <span class="todo-list__count">{{ activeItems(list).length }}</span>
        </button>

        <div v-if="expanded.has(list.entityId)" class="todo-list__body">
          <ul class="todo-items">
            <li v-for="item in activeItems(list)" :key="item.uid" class="todo-item">
              <button class="todo-item__check" @click="completeItem(list.entityId, item.uid)">
                <AppIcon name="record" :size="22" />
              </button>
              <span class="todo-item__summary">{{ item.summary }}</span>
              <button class="todo-item__remove" @click="removeItem(list.entityId, item.uid)">
                <AppIcon name="close" :size="18" />
              </button>
            </li>
          </ul>

          <div v-if="addingTo === list.entityId" class="todo-add">
            <input
              v-model="newItemText[list.entityId]"
              class="todo-add__input"
              placeholder="New item…"
              autofocus
              @keydown="onAddKeydown($event, list.entityId)"
            />
            <button class="todo-add__submit" @click="handleAdd(list.entityId)">
              <AppIcon name="add" :size="20" />
            </button>
          </div>

          <button v-else class="todo-add-trigger" @click="addingTo = list.entityId">
            <AppIcon name="add" :size="18" />
            Add item
          </button>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.todo-lists {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.todo-skeleton {
  height: 80px;
  border-radius: var(--radius-sm);
  background: var(--white-trans-10);
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

.todo-list {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.todo-list__header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: none;
  border: none;
  padding: 0.4rem 0;
  cursor: pointer;
  width: 100%;
  text-align: left;
}

.todo-list__caret {
  color: var(--white-trans-40);
  flex-shrink: 0;
}

.todo-list__name {
  font-size: var(--text-base);
  color: var(--white-trans-70);
  font-weight: 500;
  letter-spacing: 0.3px;
  flex: 1;
}

.todo-list__count {
  font-size: var(--text-sm);
  color: var(--white-trans-30);
}

.todo-list__body {
  display: flex;
  flex-direction: column;
  margin-left: 0.45rem;
  padding-left: 1rem;
  border-left: 1px solid var(--white-trans-10);
}

.todo-items {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
}

.todo-item {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.55rem 0;
  border-bottom: 1px solid var(--white-trans-10);

  &:last-child {
    border-bottom: none;
  }
}

.todo-item__check {
  background: none;
  border: none;
  padding: 0;
  display: flex;
  cursor: pointer;
  color: var(--white-trans-30);
  flex-shrink: 0;
  transition: color 0.15s;

  &:hover {
    color: var(--white-trans-70);
  }
}

.todo-item__summary {
  flex: 1;
  font-size: var(--text-base);
  color: var(--white-trans-70);
  line-height: 1.3;
}

.todo-item__remove {
  background: none;
  border: none;
  padding: 0;
  display: flex;
  cursor: pointer;
  /* Always faintly visible: the frame is touch-only, so a hover reveal
     would hide it entirely */
  color: var(--white-trans-20);
  flex-shrink: 0;
  transition: color 0.15s;

  &:hover {
    color: var(--white-trans-70) !important;
  }
}

.todo-add-trigger {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  background: none;
  border: none;
  padding: 0.55rem 0;
  cursor: pointer;
  font-size: var(--text-sm);
  color: var(--white-trans-30);
  transition: color 0.15s;

  &:hover {
    color: var(--white-trans-60);
  }
}

.todo-add {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.45rem 0;
}

.todo-add__input {
  flex: 1;
  background: none;
  border: none;
  border-bottom: 1px solid var(--white-trans-20);
  padding: 0.2rem 0;
  font-size: var(--text-base);
  color: white;
  outline: none;
  font-family: inherit;

  &::placeholder {
    color: var(--white-trans-30);
  }
}

.todo-add__submit {
  background: none;
  border: none;
  padding: 0;
  display: flex;
  cursor: pointer;
  color: var(--white-trans-40);
  transition: color 0.15s;

  &:hover {
    color: var(--white-trans-80);
  }
}
</style>
