import type { CalendarEvent } from '#shared/types/home'

const SOON_MS = 60 * 60 * 1000

// The next timed event on any day, and how far off it is
export function useNextEvent() {
  const { now } = useDateTime()
  const { events } = storeToRefs(useCalendarStore())

  const next = computed(() => (events.value ?? [])
    .filter(event => !event.allDay && eventStart(event) > now.value)
    .reduce<CalendarEvent | null>((soonest, event) => (soonest && eventStart(soonest) <= eventStart(event) ? soonest : event), null))

  return {
    next,
    // Within the hour
    soon: computed(() => next.value !== null && eventStart(next.value) - now.value <= SOON_MS),
    countdown: computed(() => (next.value ? startsIn(eventStart(next.value), now.value) : '')),
  }
}
