<script setup lang="ts">
import type { SolarIconName } from '~/utils/solarIcons'

// A round header button for ReaderDialog. `label` is always the accessible
// name; with `showLabel` it's also shown beside the icon as a pill (wider
// screens only: phones keep the round icon). With `href` it's a link.
defineProps<{
  icon: SolarIconName
  label: string
  showLabel?: boolean
  active?: boolean
  disabled?: boolean
  href?: string
}>()
</script>

<template>
  <component
    :is="href ? 'a' : 'button'"
    class="reader-dialog-button"
    :class="{ 'reader-dialog-button--active': active, 'reader-dialog-button--labelled': showLabel }"
    :href="href"
    :target="href ? '_blank' : undefined"
    :rel="href ? 'noopener noreferrer' : undefined"
    :data-no-popover="href ? '' : undefined"
    :disabled="disabled || undefined"
    :aria-label="label"
  >
    <AppIcon :name="icon" :size="26" />
    <span v-if="showLabel" class="reader-dialog-button__label">{{ label }}</span>
  </component>
</template>

<style scoped>
/* 56px: comfortable touch target on a wall display */
.reader-dialog-button {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  width: 3.5rem;
  height: 3.5rem;
  border-radius: var(--radius-round);
  border: none;
  background: var(--ink-10);
  color: var(--ink-80);
  font: inherit;
  cursor: pointer;
  transition: background 0.15s, transform 0.1s, opacity 0.15s;

  &:active {
    transform: scale(0.94);
  }

  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
}

.reader-dialog-button--labelled {
  width: auto;
  padding: 0 1.25rem 0 1rem;
  border-radius: var(--radius-pill);
}

.reader-dialog-button__label {
  font-size: var(--text-base);
  white-space: nowrap;
}

.reader-dialog-button--active {
  background: var(--ink-30);
  color: var(--ink-100);
}

@media (width < 48rem) {
  .reader-dialog-button {
    width: 2.75rem;
    height: 2.75rem;
  }

  .reader-dialog-button--labelled {
    width: 2.75rem;
    padding: 0;
    border-radius: var(--radius-round);
  }

  .reader-dialog-button__label {
    display: none;
  }
}
</style>
