<script setup lang="ts">
// A titled card of settings on the settings page. Put SettingsRow (or a
// list of SettingsItem) inside; rows are divided by soft rules.
defineProps<{
  title?: string
  // One line under the title, e.g. who the settings apply to
  description?: string
}>()
</script>

<template>
  <section class="settings-group">
    <header v-if="title || description" class="settings-group__header">
      <h2 v-if="title" class="settings-group__title">{{ title }}</h2>
      <p v-if="description" class="settings-group__description">{{ description }}</p>
    </header>
    <div class="settings-group__card">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.settings-group {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.settings-group__header {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  padding: 0 0.25rem;
}

.settings-group__title {
  font-size: var(--text-sm);
  font-weight: 500;
  letter-spacing: 0.6px;
  text-transform: uppercase;
  color: var(--ink-60);
}

.settings-group__description {
  font-size: var(--text-sm);
  color: var(--ink-50);
}

/* Same glass sheet as the side panel (tint only on the frame) */
.settings-group__card {
  display: flex;
  flex-direction: column;
  padding: 0.25rem 1.25rem;
  border: 1px solid var(--glass-edge);
  border-radius: var(--radius-3xl);
  background: var(--glass);
  backdrop-filter: var(--glass-blur);
  box-shadow: var(--shadow-card);
}

@media (max-width: 30rem) {
  .settings-group__card {
    padding: 0.25rem 1rem;
  }
}
</style>
