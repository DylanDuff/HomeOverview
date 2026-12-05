<script setup lang="ts">
// A line of status on the Media page: an empty list, or (error) why a
// server couldn't be read
defineProps<{ error?: boolean }>()
</script>

<template>
  <p class="media-note" :class="{ 'media-note--error': error }"><slot /></p>
</template>

<style scoped>
.media-note {
  font-size: var(--text-sm);
  color: var(--ink-50);
}

.media-note--error {
  color: var(--danger);
}
</style>
