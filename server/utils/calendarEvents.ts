import type { CalendarEvent } from '#shared/types/home'
import type { HaCalendar } from './calendarConfig'

// Events from every Home Assistant calendar, merged and sorted. Covers the
// whole current month (for agents' context) and at least DAYS_AHEAD days
// (for the agenda and days off). HA fetches are cached for a minute, keyed
// by request path like cached(): Refresh data adds ?_v= to bypass it.
// Used by GET /api/calendar (shown calendars) and the layout schedule's
// days off (server/utils/layoutConfig.ts).

const DAYS_AHEAD = 14

interface HaEventTime {
  dateTime?: string
  date?: string
}

interface HaCalendarEvent {
  uid?: string
  summary: string
  start: HaEventTime
  end: HaEventTime
  location?: string
  recurrence_id?: string
}

function toEvent(calendar: HaCalendar, event: HaCalendarEvent): CalendarEvent {
  const allDay = !event.start.dateTime
  const start = event.start.dateTime ?? event.start.date ?? ''
  return {
    // Recurring instances share a uid, so add the instance id / start
    uid: `${calendar.entity_id}:${event.uid ?? event.summary}:${event.recurrence_id ?? start}`,
    calendarId: calendar.entity_id,
    calendarName: calendar.name,
    title: event.summary,
    start,
    end: event.end.dateTime ?? event.end.date ?? start,
    allDay,
    location: event.location || null,
  }
}

export const allCalendarEvents = defineCachedFunction(async (_path: string): Promise<CalendarEvent[]> => {
  const calendars = await listHaCalendars()
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const start = new Date(today.getFullYear(), today.getMonth(), 1)
  const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 1)
  const agendaEnd = new Date(today)
  agendaEnd.setDate(agendaEnd.getDate() + DAYS_AHEAD)
  const end = monthEnd > agendaEnd ? monthEnd : agendaEnd
  const range = `start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`

  const perCalendar = await Promise.all(calendars.map(async calendar =>
    (await haFetch<HaCalendarEvent[]>(`/api/calendars/${calendar.entity_id}?${range}`))
      .map(event => toEvent(calendar, event)),
  ))

  return perCalendar.flat().sort((a, b) => a.start.localeCompare(b.start))
}, { maxAge: 60, name: 'calendar-events', getKey: (path: string) => path })
