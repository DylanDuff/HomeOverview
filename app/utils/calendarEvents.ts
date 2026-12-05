import type { CalendarEvent } from '#shared/types/home'

// Time maths for CalendarEvent. All-day events carry YYYY-MM-DD dates with
// an exclusive `end` (HA/iCal), read here as local midnights.

const DAY_MS = 86_400_000

function localMidnight(date: string): number {
  return new Date(`${date}T00:00:00`).getTime()
}

export function eventStart(event: CalendarEvent): number {
  return event.allDay ? localMidnight(event.start) : new Date(event.start).getTime()
}

export function eventEnd(event: CalendarEvent): number {
  return event.allDay ? localMidnight(event.end) : new Date(event.end).getTime()
}

// YYYY-MM-DD in local time
export function localDateOf(ms: number): string {
  return new Date(ms).toLocaleDateString('en-CA')
}

// Last day an all-day event covers when it spans several, else null
export function lastDayOf(event: CalendarEvent): string | null {
  if (!event.allDay || eventEnd(event) - eventStart(event) <= DAY_MS) return null
  return localDateOf(eventEnd(event) - DAY_MS)
}

// "10am to 11:30am", or "All day"
export function timeRange(event: CalendarEvent): string {
  if (event.allDay) return 'All day'
  return `${shortTime(new Date(event.start))} to ${shortTime(new Date(event.end))}`
}

// Countdown to `start`: "in 50m", "in 2h 15m", else "Tomorrow 12pm" / "Mon 7pm"
export function startsIn(start: number, now: number): string {
  const minutes = Math.max(1, Math.ceil((start - now) / 60_000))
  if (minutes < 60) return `in ${minutes}m`
  if (minutes < 12 * 60) {
    const rest = minutes % 60
    return `in ${Math.floor(minutes / 60)}h${rest ? ` ${rest}m` : ''}`
  }
  const day = relativeDayLabel(localDateOf(start))
  return `${day.charAt(0).toUpperCase()}${day.slice(1)} ${shortTime(new Date(start))}`
}
