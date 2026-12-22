<script setup lang="ts">
// Outside weekday daytime the dashboard hides email. The agent writing the
// summary can flag what can't wait for the morning (Summary.urgent,
// docs/summary-format.md), and only that shows, here.
const { data } = storeToRefs(useUpdatesStore())
const urgent = computed(() => data.value?.urgent ?? [])
</script>

<template>
  <section v-if="urgent.length" class="urgent" aria-label="Urgent email">
    <AppIcon name="letter-unread" :size="22" class="urgent__icon" />
    <div class="urgent__body">
      <span class="urgent__label">Can't wait till morning</span>
      <p v-for="email in urgent" :key="email.from + email.context" class="urgent__email">
        <strong>{{ email.from }}:</strong> {{ email.context }}
      </p>
    </div>
  </section>
</template>

<style scoped>
.urgent {
  display: flex;
  gap: 0.9rem;
  padding: 1rem 1.25rem;
  border: 1px solid var(--tile-on-edge);
  border-radius: var(--radius-2xl);
  background: var(--tile-on);
  color: var(--tile-on-text);
}

.urgent__icon {
  flex-shrink: 0;
  color: var(--tile-on-icon);
}

.urgent__body {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.urgent__label {
  font-size: var(--text-xs);
  letter-spacing: 1.2px;
  text-transform: uppercase;
  color: var(--tile-on-detail);
}

.urgent__email {
  font-size: var(--text-lg);
  line-height: 1.35;

  strong {
    font-weight: 600;
  }
}
</style>
