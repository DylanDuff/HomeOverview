<script setup lang="ts">
import type { AgentNode } from '#shared/types/agentView'

// Upcoming calendar events as one-line rows grouped by day
const props = defineProps<{ node: Extract<AgentNode, { type: 'events' }> }>()

const { events } = storeToRefs(useCalendarStore())
const { now } = useDateTime()

const DAY_MS = 24 * 60 * 60 * 1000

const days = computed(() => {
  const until = now.value + (props.node.days ?? 3) * DAY_MS
  const upcoming = (events.value ?? [])
    .filter(event => new Date(event.end).getTime() > now.value && new Date(event.start).getTime() < until)
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, props.node.limit ?? 6)
  const grouped = new Map<string, typeof upcoming>()
  for (const event of upcoming) {
    const label = dayLabel(new Date(event.start))
    grouped.set(label, [...(grouped.get(label) ?? []), event])
  }
  return [...grouped]
})

function dayLabel(date: Date) {
  const today = new Date(now.value)
  if (date.toDateString() === today.toDateString()) return 'Today'
  if (date.toDateString() === new Date(now.value + DAY_MS).toDateString()) return 'Tomorrow'
  return date.toLocaleDateString('en-AU', { weekday: 'long' })
}

const timeOf = (start: string) => new Date(start).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' })
</script>

<template>
  <div class="agent-events">
    <section v-for="[day, entries] in days" :key="day" class="agent-events__day">
      <h3 class="agent-events__label">{{ day }}</h3>
      <p v-for="event in entries" :key="event.uid" class="agent-events__row">
        <span class="agent-events__time">{{ event.allDay ? 'All day' : timeOf(event.start) }}</span>
        <span class="agent-events__title">{{ event.title }}</span>
      </p>
    </section>
    <p v-if="!days.length" class="agent-events__row agent-events__empty">Nothing coming up</p>
  </div>
</template>

<style scoped>
.agent-events {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}
.agent-events__label {
  margin: 0 0 0.3rem;
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ink-50);
}
.agent-events__row {
  display: flex;
  gap: 0.75rem;
  margin: 0;
  padding: 0.3rem 0;
  color: var(--ink-90);
}
.agent-events__time {
  flex: 0 0 4.5rem;
  color: var(--ink-50);
  font-variant-numeric: tabular-nums;
}
.agent-events__title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.agent-events__empty {
  color: var(--ink-50);
}
</style>
