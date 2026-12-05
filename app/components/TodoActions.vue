<script setup lang="ts">
import type { TodoItem, TodoList } from '~/stores/todos'

// Long-press menu for one reminder (TodoLists): rename it, or delete it.
const props = defineProps<{ list: TodoList, item: TodoItem }>()
const emit = defineEmits<{ close: [] }>()

const store = useTodosStore()
const summary = ref(props.item.summary)
const busy = ref(false)
const error = ref<string | null>(null)

const renamed = computed(() => summary.value.trim() && summary.value.trim() !== props.item.summary)

async function run(action: () => Promise<unknown>) {
  busy.value = true
  error.value = null
  try {
    await action()
    emit('close')
  }
  catch {
    error.value = 'That didn\'t work. Try again.'
  }
  finally {
    busy.value = false
  }
}

const rename = () => renamed.value && run(() => store.renameItem(props.list.entityId, props.item.uid, summary.value.trim()))
const remove = () => run(() => store.removeItem(props.list.entityId, props.item.uid))
</script>

<template>
  <ControlOverlay :name="list.name" :value="item.summary" @close="emit('close')">
    <div class="todo-actions">
      <form class="todo-actions__rename" @submit.prevent="rename">
        <SettingsInput v-model="summary" aria-label="Name" enterkeyhint="done" />
        <SettingsButton icon="pen" strong :disabled="busy || !renamed">Rename</SettingsButton>
      </form>
      <SettingsButton icon="trash-bin-minimalistic" :disabled="busy" @click="remove">
        Delete
      </SettingsButton>
      <p v-if="error" class="todo-actions__error">{{ error }}</p>
    </div>
  </ControlOverlay>
</template>

<style scoped>
.todo-actions {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.6rem;
  width: min(22rem, calc(100vw - 2rem));
}

.todo-actions__rename {
  display: flex;
  gap: 0.5rem;
}

.todo-actions__error {
  font-size: var(--text-sm);
  text-align: center;
  color: var(--danger);
}
</style>
