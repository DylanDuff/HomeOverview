<script setup lang="ts">
import type { SolarIconName } from '~/utils/solarIcons'

// A row in a settings list (a feed, a panel device): optional icon, title,
// subtitle, and trailing buttons in the slot. Rendered as an <li> by
// default; pass as="button" to make the whole row tappable.
withDefaults(defineProps<{
  title: string
  subtitle?: string
  icon?: SolarIconName
  as?: 'li' | 'button'
}>(), { as: 'li' })
</script>

<template>
  <component :is="as" class="settings-item" :class="{ 'settings-item--button': as === 'button' }">
    <AppIcon v-if="icon" :name="icon" :size="22" class="settings-item__icon" />
    <span class="settings-item__text">
      <span class="settings-item__title">{{ title }}</span>
      <span v-if="subtitle" class="settings-item__subtitle">{{ subtitle }}</span>
    </span>
    <slot />
  </component>
</template>

<style scoped>
.settings-item {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 3.75rem;
  padding: 0.5rem 0;

  & + & {
    border-top: 1px solid var(--ink-10);
  }
}

.settings-item--button {
  width: 100%;
  border: none;
  background: none;
  font: inherit;
  cursor: pointer;

  & + & {
    border-top: 1px solid var(--ink-10);
  }

  &:active {
    background: var(--ink-10);
  }
}

.settings-item__icon {
  flex-shrink: 0;
  color: var(--ink-50);
}

.settings-item__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  text-align: left;
}

.settings-item__title {
  font-size: var(--text-base);
  color: var(--ink-90);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.settings-item__subtitle {
  font-size: var(--text-sm);
  color: var(--ink-50);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
