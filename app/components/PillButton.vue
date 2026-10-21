<script setup lang="ts">
// Small, faint outline pill for secondary controls (e.g. the dummy summary
// switchers). Padding keeps a usable touch target despite the small text.
</script>

<template>
  <button class="pill-button">
    <slot />
  </button>
</template>

<style scoped>
.pill-button {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  padding: 0.35rem 0.6rem;
  border: 1px solid var(--white-trans-20);
  border-radius: 999px;
  background: transparent;
  color: var(--white-trans-50);
  font: inherit;
  letter-spacing: inherit;
  text-transform: inherit;
  cursor: pointer;
  transition: color 0.15s, border-color 0.15s;

  &:active {
    color: white;
    border-color: var(--white-trans-50);
  }
}
</style>
