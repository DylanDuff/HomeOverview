<script setup lang="ts" generic="Value extends string | number | boolean | null">
// Pill-shaped single-choice control (iOS style), 44px tall for touch.
// `wrap` lays many options out in rows instead of squeezing one line.
defineProps<{
  options: { value: Value, label: string }[]
  label: string
  wrap?: boolean
}>()
const selected = defineModel<Value>({ required: true })
</script>

<template>
  <div class="segmented" :class="{ 'segmented--wrap': wrap }" role="radiogroup" :aria-label="label">
    <button
      v-for="option in options"
      :key="String(option.value)"
      class="segmented__option"
      :class="{ 'segmented__option--active': selected === option.value }"
      role="radio"
      :aria-checked="selected === option.value"
      @click="selected = option.value"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<style scoped>
.segmented {
  display: grid;
  grid-auto-columns: 1fr;
  grid-auto-flow: column;
  gap: 0.3rem;
  padding: 0.3rem;
  border-radius: var(--radius-pill);
  background: var(--ink-10);
}

.segmented--wrap {
  grid-auto-flow: row;
  grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr));
  border-radius: var(--radius-3xl);
}

.segmented__option {
  min-width: 0;
  height: 2.75rem;
  padding: 0 0.5rem;
  border: none;
  border-radius: var(--radius-pill);
  background: none;
  font: inherit;
  font-size: var(--text-base);
  color: var(--ink-60);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
}

.segmented__option--active {
  background: var(--selected);
  color: var(--on-selected);
}
</style>
