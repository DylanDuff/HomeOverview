<script setup lang="ts">
import type { CalendarEvent } from '#shared/types/home'

// Weekend day: what's on today and tomorrow, and the shopping list, as
// three short cards under the weather.
const today = useDayEvents(0)
const tomorrow = useDayEvents(1)
const { lists } = storeToRefs(useTodosStore())

const MAX_EVENTS = 3
const MAX_ITEMS = 6

const label = (event: CalendarEvent) => (event.allDay ? 'All day' : shortTime(new Date(event.start)))

const days = computed(() => [
  { key: 'today', title: 'Later today', events: [...today.allDay.value, ...today.remaining.value].slice(0, MAX_EVENTS) },
  { key: 'tomorrow', title: 'Tomorrow', events: tomorrow.all.value.slice(0, MAX_EVENTS) },
])

// The list called shopping or groceries, else the first with something on it
const shopping = computed(() => {
  const open = (lists.value ?? []).map(list => ({ ...list, items: list.items.filter(item => item.status === 'needs_action') }))
  return open.find(list => /shop|grocer/i.test(list.name) && list.items.length) ?? open.find(list => list.items.length) ?? null
})
</script>

<template>
  <div class="plans">
    <LeadCard v-for="day in days" :key="day.key" :label="day.title" icon="calendar">
      <ul v-if="day.events.length" class="plans__events">
        <li v-for="event in day.events" :key="event.uid" class="plans__event">
          <span class="plans__when">{{ label(event) }}</span>
          <span class="plans__title">{{ event.title }}</span>
          <span v-if="event.location" class="plans__where">{{ event.location }}</span>
        </li>
      </ul>
      <p v-else class="plans__free">Nothing booked</p>
    </LeadCard>
    <LeadCard v-if="shopping" :label="`${shopping.name} · ${shopping.items.length}`" icon="checklist-minimalistic">
      <p class="plans__items">{{ shopping.items.slice(0, MAX_ITEMS).map(item => item.summary).join(', ') }}<template v-if="shopping.items.length > MAX_ITEMS">…</template></p>
    </LeadCard>
  </div>
</template>

<style scoped>
.plans {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: 1rem;
}

.plans__events {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.plans__event {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}

.plans__when,
.plans__where {
  font-size: var(--text-sm);
  color: var(--ink-70);
}

.plans__title {
  font-size: var(--text-xl);
  font-weight: 500;
  line-height: 1.2;
}

.plans__free {
  font-size: var(--text-xl);
  color: var(--ink-70);
}

.plans__items {
  font-size: var(--text-lg);
  line-height: 1.45;
}
</style>
