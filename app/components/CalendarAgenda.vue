<script setup lang="ts">
import type { CalendarEvent } from '#shared/types/home'
import { daysUntil } from '~/composables/useSummaryParser'

// Month overview, then an agenda of upcoming events grouped by day.
const { events, pending } = storeToRefs(useCalendarStore())

// Distinct per-calendar colours, only shown when there's more than one
// (theme tokens --calendar-1…5 in main.css)
const CALENDAR_COLOURS = [1, 2, 3, 4, 5].map(n => `var(--calendar-${n})`)

// Sorted so a calendar keeps its colour whichever has the next event
const calendarIds = computed(() => [...new Set((events.value ?? []).map(event => event.calendarId))].sort())

function colourOf(event: CalendarEvent): string | undefined {
  if (calendarIds.value.length < 2) return undefined
  return CALENDAR_COLOURS[calendarIds.value.indexOf(event.calendarId) % CALENDAR_COLOURS.length]
}

// YYYY-MM-DD in local time
function localDate(event: CalendarEvent): string {
  return event.allDay ? event.start : new Date(event.start).toLocaleDateString('en-CA')
}

function dayHeading(date: string): string {
  const diff = daysUntil(date)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'short' })
}

function timeOf(value: string): string {
  return new Date(value).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' })
}

function timeRange(event: CalendarEvent): string {
  return event.allDay ? 'All day' : `${timeOf(event.start)} – ${timeOf(event.end)}`
}

// Every date with an event this month or ahead (past included, for the month view)
const eventDates = computed(() => new Set((events.value ?? []).map(localDate)))

const dayRefs = new Map<string, Element>()

function scrollToDay(date: string) {
  dayRefs.get(date)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const days = computed(() => {
  const groups = new Map<string, CalendarEvent[]>()
  for (const event of events.value ?? []) {
    const date = localDate(event)
    if (daysUntil(date) < 0) continue
    groups.set(date, [...(groups.get(date) ?? []), event])
  }
  return [...groups].map(([date, dayEvents]) => ({ date, heading: dayHeading(date), events: dayEvents }))
})
</script>

<template>
  <div class="agenda">
    <MiniMonth :event-dates="eventDates" @select="scrollToDay" />

    <div v-if="pending && !events" class="agenda__skeleton" />

    <p v-else-if="days.length === 0" class="agenda__empty">
      Nothing coming up.
    </p>

    <section
      v-for="day in days"
      v-else
      :key="day.date"
      :ref="el => el ? dayRefs.set(day.date, el as Element) : dayRefs.delete(day.date)"
      class="agenda__day"
    >
      <h3 class="agenda__heading" :class="{ 'agenda__heading--today': day.heading === 'Today' }">
        {{ day.heading }}
      </h3>
      <ul class="agenda__events">
        <li v-for="event in day.events" :key="event.uid" class="agenda__event">
          <span class="agenda__bar" :style="{ background: colourOf(event) }" />
          <span class="agenda__body">
            <span class="agenda__title">{{ event.title }}</span>
            <span class="agenda__meta">
              {{ timeRange(event) }}<template v-if="event.location"> · {{ event.location }}</template>
            </span>
          </span>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.agenda {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.agenda__empty {
  font-size: var(--text-base);
  color: var(--ink-50);
}

.agenda__heading {
  margin: 0 0 0.4rem;
  font-size: var(--text-sm);
  font-weight: 500;
  letter-spacing: 0.3px;
  color: var(--ink-50);
}

.agenda__heading--today {
  color: var(--accent);
}

.agenda__events {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.agenda__event {
  display: flex;
  gap: 0.7rem;
  padding: 0.6rem 0.7rem;
  border-radius: var(--radius-lg);
  background: var(--ink-10);
}

/* Calendar colour when there's more than one calendar, else neutral */
.agenda__bar {
  flex-shrink: 0;
  width: 3px;
  border-radius: var(--radius-pill);
  background: var(--ink-30);
}

.agenda__body {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;
}

.agenda__title {
  font-size: var(--text-base);
  color: var(--ink-90);
}

.agenda__meta {
  font-size: var(--text-sm);
  color: var(--ink-50);
  font-variant-numeric: tabular-nums;
}

.agenda__skeleton {
  height: 8rem;
  border-radius: var(--radius-lg);
  background: var(--ink-10);
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}
</style>
