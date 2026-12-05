<script setup lang="ts">
// Full-screen dimmed overlay for adjusting one control (brightness, climate).
// Shows the control's name and current value above the slot; tapping the
// backdrop closes it. Wrap it in <Transition name="control-overlay"> to
// fade it in and pop its content (styles below).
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
  max-width: calc(100vw - 2rem);
  text-align: center;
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

<!-- Unscoped: the Transition classes land on this root from the parent -->
<style>
.control-overlay-enter-active,
.control-overlay-leave-active {
  transition: opacity 0.2s ease;

  .control-overlay__content {
    transition: transform 0.25s cubic-bezier(0.2, 0.9, 0.3, 1.2);
  }
}

.control-overlay-enter-from,
.control-overlay-leave-to {
  opacity: 0;

  .control-overlay__content {
    transform: scale(0.85);
  }
}
</style>
