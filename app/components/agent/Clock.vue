<script setup lang="ts">
// The dashboard's own clock (useDateTime), so it matches the header and
// hydrates with the server's value
defineProps<{ show: 'time' | 'date' | 'both' }>()
const { formattedTime, formattedDate } = useDateTime()
</script>

<template>
  <span class="agent-clock-text">
    <span v-if="show !== 'date'">{{ formattedTime }}</span>
    <span v-if="show !== 'time'" class="agent-clock-text__date">{{ formattedDate }}</span>
  </span>
</template>

<style scoped>
.agent-clock-text {
  display: inline-flex;
  flex-direction: column;
  gap: 0.25em;
}
.agent-clock-text__date {
  font-size: 0.3em;
  color: var(--ink-60);
}
.agent-clock-text__date:only-child {
  font-size: inherit;
  color: inherit;
}
</style>
