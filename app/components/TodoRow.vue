<script setup lang="ts">
import type { TodoItem } from '#shared/types/home'

// One reminder: the whole row is the tap target (tick) and long-press
// target (menu); TodoLists binds both. `ticked` = completing, shown struck
// through until it leaves.
const props = defineProps<{ item: TodoItem, now: number, ticked: boolean }>()

const due = computed(() => props.item.due ? dueLabel(props.item.due, props.now) : null)
</script>

<template>
  <li class="todo-row" :class="{ 'todo-row--ticked': ticked }" role="button" :aria-pressed="ticked">
    <span class="todo-row__check">
      <AppIcon v-if="ticked" name="check" bold :size="14" />
    </span>
    <span class="todo-row__text">
      <span class="todo-row__summary">{{ item.summary }}</span>
      <span v-if="item.description" class="todo-row__description">{{ item.description }}</span>
    </span>
    <span v-if="due" class="todo-row__due" :class="`todo-row__due--${due.tone}`">{{ due.text }}</span>
  </li>
</template>

<style scoped>
.todo-row {
  /* Long press is ours; no text selection or callout */
  -webkit-touch-callout: none;
  user-select: none;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.7rem 0.1rem;
  border-bottom: 1px solid var(--ink-10);
  cursor: pointer;
}

.todo-row__check {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 1.5rem;
  height: 1.5rem;
  border: 1.5px solid var(--ink-30);
  /* Round, square on Bauhaus (its pill radius is 0) */
  border-radius: var(--radius-pill);
  transition: background 0.15s, border-color 0.15s;
}

.todo-row__text {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.todo-row__summary {
  font-size: var(--text-base);
  color: var(--ink-90);
  line-height: 1.3;
}

.todo-row__description {
  font-size: var(--text-xs);
  color: var(--ink-50);
  line-height: 1.35;
}

.todo-row__due {
  flex-shrink: 0;
  font-size: var(--text-xs);
  color: var(--ink-50);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.todo-row__due--soon {
  color: var(--ink-80);
  font-weight: 500;
}

.todo-row__due--late {
  color: var(--danger);
  font-weight: 600;
}

.todo-row--ticked {
  .todo-row__check {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--on-accent);
  }

  .todo-row__summary {
    color: var(--ink-40);
    text-decoration: line-through;
  }
}
</style>
