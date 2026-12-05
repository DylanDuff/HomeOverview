<script setup lang="ts">
import type { SolarIconName } from '~/utils/solarIcons'

// Pill button for settings actions. Attributes (type, disabled, @click…)
// fall through to the <button>. `strong` is the slightly heavier fill for
// a form's submit.
defineProps<{
  icon?: SolarIconName
  spin?: boolean
  strong?: boolean
}>()
</script>

<template>
  <button class="settings-button" :class="{ 'settings-button--strong': strong }">
    <AppIcon v-if="icon" :name="icon" :size="20" :class="{ 'settings-button__spin': spin }" />
    <slot />
  </button>
</template>

<style scoped>
.settings-button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  height: 3rem;
  padding: 0 1.25rem;
  border: none;
  border-radius: var(--radius-pill);
  background: var(--ink-10);
  font: inherit;
  font-size: var(--text-base);
  color: var(--ink-90);
  white-space: nowrap;
  cursor: pointer;

  &:disabled {
    cursor: default;
    color: var(--ink-50);
  }
}

.settings-button--strong {
  background: var(--ink-20);
  color: var(--ink-100);
}

.settings-button__spin {
  animation: settings-button-spin 0.8s linear infinite;
}

@keyframes settings-button-spin {
  to { transform: rotate(360deg); }
}
</style>
