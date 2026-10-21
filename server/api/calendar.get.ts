import type { CalendarEvent } from '#shared/types/home'

// Events from every Home Assistant calendar, merged and sorted. Covers the
// whole current month (for the month overview) and at least DAYS_AHEAD days
// (for the agenda). Calendar events don't arrive on the live stream, so the
// client polls this.

const DAYS_AHEAD = 14

interface HaCalendar {
  entity_id: string
  name: string
}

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

export default cached(async (): Promise<CalendarEvent[]> => {
  const calendars = await haFetch<HaCalendar[]>('/api/calendars')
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
}, 60) // 1 minute
