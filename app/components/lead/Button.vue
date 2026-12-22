<script setup lang="ts">
import type { SolarIconName } from '~/utils/solarIcons'

// A lead section's one action ("Turn on the TV", "Turn off"). `quiet` is
// the glass version for a second, lesser action.
defineProps<{ icon?: SolarIconName, quiet?: boolean }>()
</script>

<template>
  <button type="button" class="lead-button" :class="{ 'lead-button--quiet': quiet }">
    <AppIcon v-if="icon" :name="icon" :size="18" />
    <slot />
  </button>
</template>

<style scoped>
.lead-button {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 0.5rem;
  min-height: 2.75rem;
  padding: 0 1.2rem;
  border: 1px solid transparent;
  border-radius: var(--radius-pill);
  background: var(--ink-100);
  color: var(--inverse);
  font: inherit;
  font-size: var(--text-base);
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  &:active {
    opacity: 0.8;
  }
}

.lead-button--quiet {
  border-color: var(--glass-edge);
  background: var(--glass);
  color: var(--ink-100);
  font-weight: 400;
}
</style>
