<script setup lang="ts">
// Full-screen dimmed overlay for adjusting one control (brightness, climate).
// Shows the control's name and current value above the slot; tapping the
// backdrop closes it. ControlGroup animates `.control-overlay__content`.
defineProps<{ name: string, value: string }>()
const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <div class="control-overlay" @click.self="emit('close')">
    <div class="control-overlay__label">
      <span class="control-overlay__name">{{ name }}</span>
      <span class="control-overlay__value">{{ value }}</span>
    </div>
    <div class="control-overlay__content">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.control-overlay {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1.25rem;
  background: var(--scrim);
  backdrop-filter: var(--scrim-blur);
}

.control-overlay__label {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  pointer-events: none;
}

.control-overlay__name {
  font-size: var(--text-base);
  color: var(--ink-70);
}

.control-overlay__value {
  font-size: var(--text-3xl);
  font-weight: 600;
  color: var(--ink-100);
  font-variant-numeric: tabular-nums;
}

.control-overlay__content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.25rem;
}
</style>
