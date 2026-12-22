import { completeLayoutSchedule, localDateKey, type LayoutConfig, type LayoutSchedule } from '#shared/utils/layouts'

// The household's layout schedule (Settings > Layouts), shared by every
// device: Nitro `config` mount. Days off come from the all-day events of
// the calendars it names, so a public holiday or a day of leave in Home
// Assistant switches the dashboard to its weekend layouts. Saving tells
// open dashboards over the live stream. Docs: docs/layouts.md.

const STORAGE_KEY = 'layout-schedule'

export async function getLayoutSchedule(): Promise<LayoutSchedule> {
  return completeLayoutSchedule(await useStorage('config').getItem(STORAGE_KEY))
}

// Every date an all-day event in the day-off calendars covers, from
// yesterday (still the layout day until dayStart). End dates are
// exclusive, as HA sends them
async function daysOff(calendars: string[], path: string): Promise<string[]> {
  if (!calendars.length) return []
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  const from = localDateKey(yesterday)
  const dates = new Set<string>()
  for (const event of await allCalendarEvents(path)) {
    if (!event.allDay || !calendars.includes(event.calendarId)) continue
    for (const day = new Date(`${event.start}T00:00:00`); localDateKey(day) < event.end; day.setDate(day.getDate() + 1)) {
      const key = localDateKey(day)
      if (key >= from) dates.add(key)
    }
  }
  return [...dates].sort()
}

// `path` keys the calendar cache (see allCalendarEvents)
export async function getLayoutConfig(path = '/api/layouts'): Promise<LayoutConfig> {
  const schedule = await getLayoutSchedule()
  return { schedule, daysOff: await daysOff(schedule.dayOffCalendars, path).catch(() => []) }
}

// Fields left out keep their saved value; holidayUntil: null ends holiday mode
export async function saveLayoutSchedule(input: Partial<LayoutSchedule>): Promise<LayoutConfig> {
  const schedule = completeLayoutSchedule({ ...await getLayoutSchedule(), ...input })
  if (input.dayOffCalendars) {
    const known = new Set((await listHaCalendars()).map(calendar => calendar.entity_id))
    schedule.dayOffCalendars = schedule.dayOffCalendars.filter(id => known.has(id))
  }
  await useStorage('config').setItem(STORAGE_KEY, schedule)
  const config = await getLayoutConfig()
  publishHomeUpdate({ kind: 'layouts', config })
  return config
}
