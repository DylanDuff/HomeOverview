<script setup lang="ts">
// One section of the side panel's Media page (Requests, Downloading…): a
// heading with an optional count, then the rows. `loading` shows skeleton
// rows instead of the slot. A <ul> in the slot is styled as the row list.
defineProps<{ title: string, count?: number, loading?: boolean }>()
</script>

<template>
  <section class="media-section">
    <h3 class="media-section__heading">
      {{ title }}
      <span v-if="count" class="media-section__count">{{ count }}</span>
    </h3>
    <div v-if="loading" class="media-section__rows">
      <div v-for="n in 2" :key="n" class="media-section__skeleton" />
    </div>
    <slot v-else />
  </section>
</template>

<style scoped>
.media-section {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.media-section__heading {
  display: flex;
  margin: 0;
  font-size: var(--text-sm);
  font-weight: 500;
  letter-spacing: 0.3px;
  color: var(--ink-50);
}

.media-section__count {
  margin-left: auto;
  color: var(--ink-50);
}

.media-section__rows,
.media-section :slotted(ul) {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.media-section__skeleton {
  height: 4.5rem;
  border-radius: var(--radius-sm);
  background: var(--ink-10);
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}
</style>
