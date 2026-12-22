import type { CalendarEvent } from '#shared/types/home'

// Events from the shown Home Assistant calendars (Settings > Calendars,
// server/utils/calendarConfig.ts). Calendar events don't arrive on the live
// stream, so the client polls this. The hidden list is applied after the
// cache (server/utils/calendarEvents.ts) so a Settings change shows at once.
export default defineEventHandler(async (event): Promise<CalendarEvent[]> => {
  const [events, hidden] = await Promise.all([allCalendarEvents(event.path), getHiddenCalendars()])
  return events.filter(event => !hidden.includes(event.calendarId))
})
