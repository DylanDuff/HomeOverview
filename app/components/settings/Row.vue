<script setup lang="ts">
// One setting: a label, an optional hint, and the control in the slot.
// Stacked by default (control full width under the label); `inline` puts a
// short control (On/Off and the like) to the right of the label instead.
defineProps<{
  label: string
  hint?: string
  inline?: boolean
}>()
</script>

<template>
  <div class="settings-row" :class="{ 'settings-row--inline': inline }">
    <div class="settings-row__text">
      <span class="settings-row__label">{{ label }}</span>
      <span v-if="hint" class="settings-row__hint">{{ hint }}</span>
    </div>
    <div class="settings-row__control">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.settings-row {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem 0;

  & + & {
    border-top: 1px solid var(--ink-10);
  }
}

.settings-row--inline {
  flex-direction: row;
  align-items: center;
  gap: 1.5rem;

  .settings-row__text {
    flex: 1;
  }

  .settings-row__control {
    flex-shrink: 0;
    width: min(16rem, 45%);
  }
}

/* Too narrow to sit beside the label: stack like a normal row */
@media (max-width: 30rem) {
  .settings-row--inline {
    flex-direction: column;
    align-items: stretch;
    gap: 0.75rem;

    .settings-row__control {
      width: auto;
    }
  }
}

.settings-row__text {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}

.settings-row__label {
  font-size: var(--text-base);
  color: var(--ink-90);
}

.settings-row__hint {
  font-size: var(--text-sm);
  color: var(--ink-50);
}

.settings-row__control {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
</style>
