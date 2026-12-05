import type { CalendarSource } from '#shared/types/home'

// Sets which calendars are hidden. Body: { hidden: string[] } of calendar
// entity ids. Ids HA doesn't know are dropped, so the list can't fill up
// with typos or calendars that were removed.
export default defineEventHandler(async (event): Promise<CalendarSource[]> => {
  const body = await readBody<{ hidden?: unknown }>(event)
  if (!Array.isArray(body?.hidden)) throw createError({ statusCode: 400, message: 'Expected { hidden: string[] }' })

  const known = new Set((await listHaCalendars()).map(calendar => calendar.entity_id))
  const hidden = [...new Set(body.hidden.filter((id): id is string => typeof id === 'string' && known.has(id)))]

  await saveHiddenCalendars(hidden)
  return await listCalendarSources()
})
