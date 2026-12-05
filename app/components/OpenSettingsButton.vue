<template>
  <!-- Small, quiet way into Settings, pinned to the bottom-left corner -->
  <NuxtLink class="open-settings" to="/settings" aria-label="Settings">
    <AppIcon name="settings" :size="20" />
  </NuxtLink>
</template>

<style scoped>
/* Glass chip in each theme's own tokens, so it sits with the side panel */
.open-settings {
  position: absolute;
  bottom: calc(var(--page-padding) + env(safe-area-inset-bottom));
  left: calc(var(--page-padding) + env(safe-area-inset-left));
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--open-settings-size);
  height: var(--open-settings-size);
  border: 1px solid var(--glass-edge);
  border-radius: var(--radius-pill);
  background: var(--glass);
  backdrop-filter: var(--glass-blur);
  color: var(--ink-60);
  opacity: 0.7;
  transition: opacity 0.2s, color 0.2s;

  &:active {
    opacity: 1;
    color: var(--ink-90);
  }

  @media (hover: hover) {
    &:hover {
      opacity: 1;
      color: var(--ink-90);
    }
  }
}
</style>
