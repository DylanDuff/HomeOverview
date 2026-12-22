<script setup lang="ts">
import type { SolarIconName } from '~/utils/solarIcons'

// The glass card each layout's lead sections sit on (tint only under
// data-lite, through --glass-blur)
defineProps<{ label: string, icon?: SolarIconName }>()
</script>

<template>
  <article class="lead-card">
    <header class="lead-card__label">
      <AppIcon v-if="icon" :name="icon" :size="14" />
      {{ label }}
      <slot name="aside" />
    </header>
    <slot />
  </article>
</template>

<style scoped>
.lead-card {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-width: 0;
  padding: 1.25rem 1.4rem;
  border: 1px solid var(--glass-edge);
  border-radius: var(--radius-3xl);
  background: var(--glass);
  backdrop-filter: var(--glass-blur);
  box-shadow: var(--shadow-card);
  color: var(--ink-100);
}

.lead-card__label {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: var(--text-xs);
  letter-spacing: 1.2px;
  text-transform: uppercase;
  color: var(--ink-70);
}
</style>
