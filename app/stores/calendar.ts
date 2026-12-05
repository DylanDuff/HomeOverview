import type { CalendarEvent } from '#shared/types/home'

// Calendar changes aren't pushed by the live stream, so poll
const POLL_MS = 5 * 60 * 1000

export const useCalendarStore = defineStore('calendar', () => {
  const app = useAppStore()
  const request = useFetch<CalendarEvent[]>(() => `/api/calendar?_v=${app.bust}`)
  const { data: events, status, refresh } = request

  if (import.meta.client) setInterval(() => refresh(), POLL_MS)

  return {
    // Awaited once in app.vue so SSR renders with data (see there)
    ready: () => request,
    events,
    // Settings changed which calendars are shown (live stream)
    refresh,
    pending: computed(() => status.value === 'pending'),
  }
})
