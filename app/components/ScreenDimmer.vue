<script setup lang="ts">
// Off the frame, long-pressing the time dims with this overlay; any tap
// clears it. The frame dims natively instead (useScreenDim).
const { dimmed, wake } = useScreenDim()
</script>

<template>
  <Transition name="screen-dimmer">
    <div v-if="dimmed" class="screen-dimmer" aria-label="Screen dimmed, tap to wake" role="button" @click="wake" />
  </Transition>
</template>

<style scoped>
/* Over everything, the phone shade and link popover included */
.screen-dimmer {
  position: fixed;
  inset: 0;
  z-index: 100;
  background: var(--dim-overlay);
  cursor: pointer;
}

.screen-dimmer-enter-active,
.screen-dimmer-leave-active {
  transition: opacity 0.4s ease;
}

.screen-dimmer-enter-from,
.screen-dimmer-leave-to {
  opacity: 0;
}
</style>
