<script setup lang="ts">
import type { CalendarEvent } from '#shared/types/home'

// "Up next" layout: the next timed event as a large card, then everything
// still to come as one line per event under small day headings.
const { events, pending } = storeToRefs(useCalendarStore())
const { now } = useDateTime()

// Distinct per-calendar colours, only shown when there's more than one
// (theme tokens --calendar-1…5 in main.css)
const CALENDAR_COLOURS = [1, 2, 3, 4, 5].map(n => `var(--calendar-${n})`)

// Sorted so a calendar keeps its colour whichever has the next event
const calendarIds = computed(() => [...new Set((events.value ?? []).map(event => event.calendarId))].sort())
const severalCalendars = computed(() => calendarIds.value.length > 1)

function colourOf(event: CalendarEvent): string | undefined {
  if (!severalCalendars.value) return undefined
  return CALENDAR_COLOURS[calendarIds.value.indexOf(event.calendarId) % CALENDAR_COLOURS.length]
}

// Anything not over yet, by real start time (the API's order compares
// all-day dates with UTC timestamps as strings), so a day's all-day events
// lead it
const upcoming = computed(() => (events.value ?? [])
  .filter(event => eventEnd(event) > now.value)
  .sort((a, b) => eventStart(a) - eventStart(b)))

const next = computed(() => upcoming.value.find(event => !event.allDay))

const today = computed(() => localDateOf(now.value))

function dayHeading(date: string): string {
  if (date === today.value) return next.value && localDateOf(eventStart(next.value)) === date ? 'Later today' : 'Today'
  if (daysUntil(date) === 1) return 'Tomorrow'
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'short' })
}

// Right-hand label: start time, "All day", or "to 23 Dec" for a run of days
function whenOf(event: CalendarEvent): string {
  if (!event.allDay) return shortTime(new Date(event.start))
  const lastDay = lastDayOf(event)
  if (!lastDay) return 'All day'
  return `to ${new Date(`${lastDay}T00:00:00`).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })}`
}

const days = computed(() => {
  const groups = new Map<string, CalendarEvent[]>()
  for (const event of upcoming.value) {
    if (event === next.value) continue
    const start = localDateOf(eventStart(event))
    const date = start < today.value ? today.value : start
    groups.set(date, [...(groups.get(date) ?? []), event])
  }
  return [...groups].map(([date, dayEvents]) => ({ date, heading: dayHeading(date), events: dayEvents }))
})
</script>

<template>
  <div class="agenda">
    <div v-if="pending && !events" class="agenda__skeleton" />

    <p v-else-if="upcoming.length === 0" class="agenda__empty">
      Nothing coming up.
    </p>

    <template v-else>
      <CalendarUpNext
        v-if="next"
        :event="next"
        :colour="colourOf(next)"
        :calendar-name="severalCalendars ? next.calendarName : undefined"
      />

      <section v-for="day in days" :key="day.date" class="agenda__day">
        <h3 class="agenda__heading">{{ day.heading }}</h3>
        <ul class="agenda__events">
          <li v-for="event in day.events" :key="event.uid" class="agenda__event">
            <span v-if="severalCalendars" class="agenda__dot" :style="{ background: colourOf(event) }" />
            <span class="agenda__title">{{ event.title }}</span>
            <span class="agenda__when">{{ whenOf(event) }}</span>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<style scoped>
.agenda {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.agenda__empty {
  font-size: var(--text-base);
  color: var(--ink-50);
}

.agenda__heading {
  margin: 0;
  padding: 0 0.15rem;
  font-size: var(--text-xs);
  font-weight: 500;
  letter-spacing: 0.3px;
  color: var(--ink-50);
}

.agenda__events {
  margin: 0;
  padding: 0;
  list-style: none;
}

.agenda__event {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.45rem 0.15rem;
  border-bottom: 1px solid var(--ink-10);
}

/* Calendar colour, only when several calendars show */
.agenda__dot {
  flex-shrink: 0;
  width: 6px;
  height: 6px;
  border-radius: var(--radius-round);
}

.agenda__title {
  flex: 1;
  overflow: hidden;
  font-size: var(--text-sm);
  color: var(--ink-90);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.agenda__when {
  font-size: var(--text-xs);
  color: var(--ink-50);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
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
