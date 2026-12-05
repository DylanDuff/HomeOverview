import type { CalendarSource } from '#shared/types/home'

export default defineEventHandler(async (): Promise<CalendarSource[]> => await listCalendarSources())
