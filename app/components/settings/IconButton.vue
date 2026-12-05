<script setup lang="ts">
import type { SolarIconName } from '~/utils/solarIcons'

// Round icon-only button for list rows (move, remove). `label` is the
// accessible name; other attributes fall through to the <button>.
defineProps<{
  icon: SolarIconName
  label: string
}>()
</script>

<template>
  <button class="settings-icon-button" :aria-label="label">
    <AppIcon :name="icon" :size="18" />
  </button>
</template>

<style scoped>
.settings-icon-button {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  border: none;
  border-radius: var(--radius-round);
  background: var(--ink-10);
  color: var(--ink-70);
  cursor: pointer;

  &:disabled {
    cursor: default;
    color: var(--ink-30);
  }
}
</style>
