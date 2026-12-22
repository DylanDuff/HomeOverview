import type { CalendarEvent } from '#shared/types/home'
import { DEFAULT_LAYOUT_SCHEDULE, layoutDay, localDateKey } from '#shared/utils/layouts'

// Local midnight of a day relative to the layout's day (0 today, 1
// tomorrow). Until the schedule's day start, today is still yesterday, so
// at 1am the night clock's "tomorrow" is the day about to start. Uses the
// shared clock, so SSR and hydration agree.
export function useLayoutDate(offset: MaybeRefOrGetter<number>) {
  const { config } = storeToRefs(useLayoutStore())
  const { now } = useDateTime()
  return computed(() => {
    const day = layoutDay(new Date(now.value), config.value?.schedule ?? DEFAULT_LAYOUT_SCHEDULE)
    day.setHours(0, 0, 0, 0)
    day.setDate(day.getDate() + toValue(offset))
    return day
  })
}

// The weather forecast's summary for that day, if it reaches that far
export function useForecastDay(offset: MaybeRefOrGetter<number>) {
  const date = useLayoutDate(offset)
  const { days } = useForecast()
  return computed(() => days.value.find(day => day.key === localDateKey(date.value)) ?? null)
}

// The calendar's events on that day, soonest first, for the layouts' lead
// sections and the greeting's line
export function useDayEvents(offset: MaybeRefOrGetter<number>) {
  const { events } = storeToRefs(useCalendarStore())
  const { now } = useDateTime()
  const date = useLayoutDate(offset)

  const all = computed<CalendarEvent[]>(() => {
    const day = new Date(date.value)
    const start = day.getTime()
    day.setDate(day.getDate() + 1)
    const end = day.getTime()
    return (events.value ?? []).filter(event => eventStart(event) < end && eventEnd(event) > start)
  })

  const timed = computed(() => all.value.filter(event => !event.allDay))

  return {
    all,
    timed,
    allDay: computed(() => all.value.filter(event => event.allDay)),
    // Timed events that haven't finished yet
    remaining: computed(() => timed.value.filter(event => eventEnd(event) > now.value)),
    // The first timed event that hasn't started yet
    next: computed(() => timed.value.find(event => eventStart(event) > now.value) ?? null),
  }
}
