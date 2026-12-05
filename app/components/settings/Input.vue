<script setup lang="ts">
// Text field for settings forms. Attributes (type, placeholder,
// aria-label, autocomplete…) fall through to the <input>.
const value = defineModel<string | number>()
</script>

<template>
  <input v-model="value" class="settings-input">
</template>

<style scoped>
.settings-input {
  width: 100%;
  min-width: 0;
  height: 3rem;
  padding: 0 1rem;
  border: none;
  border-radius: var(--radius-lg);
  background: var(--ink-10);
  font: inherit;
  font-size: var(--text-base);
  color: var(--ink-100);

  &::placeholder {
    color: var(--ink-40);
  }
}
</style>
