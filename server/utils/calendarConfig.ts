import type { CalendarSource } from '#shared/types/home'

// Which Home Assistant calendars the dashboard shows, shared by every
// device. Stored as the hidden ids (Nitro `config` mount) so a calendar
// added to HA later, e.g. a new iCloud calendar via CalDAV, shows up
// without a trip to Settings. Saving tells open dashboards to reload the
// calendar over the live stream.

export interface HaCalendar {
  entity_id: string
  name: string
}

export const listHaCalendars = () => haFetch<HaCalendar[]>('/api/calendars')

export async function getHiddenCalendars(): Promise<string[]> {
  return (await useStorage('config').getItem<string[]>('hidden-calendars')) ?? []
}

export async function saveHiddenCalendars(hidden: string[]): Promise<void> {
  await useStorage('config').setItem('hidden-calendars', hidden)
  publishHomeUpdate({ kind: 'calendar' })
}

export async function listCalendarSources(): Promise<CalendarSource[]> {
  const [calendars, hidden] = await Promise.all([listHaCalendars(), getHiddenCalendars()])
  return calendars
    .map(calendar => ({ entityId: calendar.entity_id, name: calendar.name, shown: !hidden.includes(calendar.entity_id) }))
    .sort((a, b) => a.name.localeCompare(b.name))
}
