<script setup lang="ts">
// How fresh the agent's content is: "Updated 12 min ago" from the view's
// last data change, amber once the agent missed its own refresh
// (refreshMinutes, with a little grace for a slow run)
const { view } = useAgentBindings()
const { now } = useDateTime()

const GRACE = 1.25
const MINUTE = 60_000

const age = computed(() => Math.max(0, now.value - Date.parse(view.value.dataUpdatedAt ?? view.value.publishedAt)))
const stale = computed(() => {
  const every = view.value.refreshMinutes
  return every !== undefined && age.value > every * MINUTE * GRACE
})
const label = computed(() => {
  const minutes = Math.floor(age.value / MINUTE)
  if (minutes < 1) return 'Updated just now'
  if (minutes < 60) return `Updated ${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  return hours < 24 ? `Updated ${hours} h ago` : `Updated ${Math.floor(hours / 24)} days ago`
})
</script>

<template>
  <p class="agent-updated" :class="{ 'agent-updated--stale': stale }">
    <AppIcon :name="stale ? 'danger-circle' : 'refresh'" :size="14" />
    {{ label }}<template v-if="stale"> · may be out of date</template>
  </p>
</template>

<style scoped>
.agent-updated {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin: 0;
  color: var(--ink-40);
  font-size: 0.8rem;
}
.agent-updated--stale {
  color: var(--warning);
  font-weight: 500;
}
</style>
