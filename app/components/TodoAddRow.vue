<script setup lang="ts">
// The add field at the end of each reminders list. Enter or the tick adds
// and keeps the field focused for the next item; Escape clears it.
defineProps<{ listName: string }>()
const emit = defineEmits<{ add: [summary: string] }>()

const text = ref('')

function submit() {
  const summary = text.value.trim()
  if (!summary) return
  text.value = ''
  emit('add', summary)
}
</script>

<template>
  <label class="todo-add">
    <AppIcon name="add" :size="20" class="todo-add__icon" />
    <input
      v-model="text"
      class="todo-add__input"
      :placeholder="`Add to ${listName}`"
      enterkeyhint="done"
      @keydown.enter="submit"
      @keydown.esc="text = ''"
    >
    <button v-if="text.trim()" type="button" class="todo-add__submit" aria-label="Add" @click="submit">
      <AppIcon name="check" :size="18" />
    </button>
  </label>
</template>

<style scoped>
.todo-add {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 2.9rem;
  padding: 0 0.1rem;
  color: var(--ink-40);
  cursor: text;

  &:focus-within {
    color: var(--ink-80);
  }
}

.todo-add__icon {
  flex-shrink: 0;
  /* Lines up with the rows' 1.5rem checkboxes */
  margin: 0 0.125rem;
}

.todo-add__input {
  flex: 1;
  min-width: 0;
  background: none;
  border: none;
  outline: none;
  padding: 0;
  font: inherit;
  font-size: var(--text-base);
  color: var(--ink-100);
  user-select: text;

  &::placeholder {
    color: var(--ink-40);
  }
}

.todo-add__submit {
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  border: none;
  border-radius: var(--radius-pill);
  background: var(--accent);
  color: var(--on-accent);
  cursor: pointer;
}
</style>
