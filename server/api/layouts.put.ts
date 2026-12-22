import type { LayoutConfig, LayoutSchedule } from '#shared/utils/layouts'

// Saves any fields of the layout schedule; the rest keep their value. Bad
// times are ignored and calendars Home Assistant doesn't know are dropped.
export default defineEventHandler(async (event): Promise<LayoutConfig> => {
  const body = await readBody<Partial<LayoutSchedule>>(event)
  if (typeof body !== 'object' || body === null) throw createError({ statusCode: 400, message: 'Expected a layout schedule' })
  return await saveLayoutSchedule(body)
})
