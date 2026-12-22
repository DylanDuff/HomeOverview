import type { SidePageKey } from './sidePages'
import { TIME_PATTERN } from './deviceSettings'

// Dashboard layouts by time of day and kind of day. Every layout keeps the
// greeting and the side panel; each one leads with its own section
// (DashboardPage). Which one shows is worked out on the page from the
// clock, the household's schedule and its days off (GET /api/layouts).
// Docs: docs/layouts.md.

export const LAYOUT_KEYS = ['weekday', 'weekdayEvening', 'weekendDay', 'weekendEvening', 'night'] as const

export type LayoutKey = typeof LAYOUT_KEYS[number]

export function isLayoutKey(value: unknown): value is LayoutKey {
  return LAYOUT_KEYS.includes(value as LayoutKey)
}

export const LAYOUT_DETAILS: Record<LayoutKey, { label: string, panelPage: SidePageKey | null }> = {
  // Today's catch-up paragraph and news. The panel keeps its first page
  weekday: { label: 'Weekday', panelPage: null },
  // Tomorrow beside tonight's watching; email only if the agent flags it
  weekdayEvening: { label: 'Weekday evening', panelPage: 'home' },
  // The day outside, plans and shopping. The panel keeps its first page
  // (the shopping list is already on the page)
  weekendDay: { label: 'Weekend day', panelPage: null },
  // A pick to watch fills the top
  weekendEvening: { label: 'Weekend evening', panelPage: 'media' },
  // A bedside clock
  night: { label: 'Night', panelPage: 'home' },
}

// Local times, "HH:MM". A time earlier than dayStart belongs to the next
// morning, so night can start after midnight ("00:30").
export interface LayoutSchedule {
  // The day's layouts start (the night before ends)
  dayStart: string
  // Evening layouts start
  eveningStart: string
  // Night before a working day (Sun to Thu)
  nightStart: string
  // Night before a day off (Fri, Sat, the eve of a holiday)
  lateNightStart: string
  // Home Assistant calendars whose all-day events are days off (public
  // holidays, leave). Saturday and Sunday always are
  dayOffCalendars: string[]
  // Holiday mode: every day up to and including this date (YYYY-MM-DD) is
  // a day off. null = off. Lapses by itself
  holidayUntil: string | null
}

export const DEFAULT_LAYOUT_SCHEDULE: LayoutSchedule = {
  dayStart: '05:00',
  eveningStart: '17:00',
  nightStart: '22:00',
  lateNightStart: '00:00',
  dayOffCalendars: [],
  holidayUntil: null,
}

// What GET /api/layouts and the live `layouts` update send
export interface LayoutConfig {
  schedule: LayoutSchedule
  // YYYY-MM-DD, local, from the day-off calendars (yesterday onwards)
  daysOff: string[]
}

export const LAYOUT_TIME_KEYS = ['dayStart', 'eveningStart', 'nightStart', 'lateNightStart'] as const
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

// Any stored or submitted schedule becomes a complete, valid one
export function completeLayoutSchedule(input: unknown): LayoutSchedule {
  const source = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>
  const schedule: LayoutSchedule = { ...DEFAULT_LAYOUT_SCHEDULE }
  for (const key of LAYOUT_TIME_KEYS) {
    const value = source[key]
    if (typeof value === 'string' && TIME_PATTERN.test(value)) schedule[key] = value
  }
  if (Array.isArray(source.dayOffCalendars)) {
    schedule.dayOffCalendars = [...new Set(source.dayOffCalendars.filter((id): id is string => typeof id === 'string'))]
  }
  if (typeof source.holidayUntil === 'string' && DATE_PATTERN.test(source.holidayUntil)) schedule.holidayUntil = source.holidayUntil
  return schedule
}

function minutesOf(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  return hours! * 60 + minutes!
}

// Local YYYY-MM-DD
export function localDateKey(date: Date): string {
  return date.toLocaleDateString('en-CA')
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

// A weekend, a date in daysOff, or a day before holiday mode lapses
export function isDayOff(date: Date, { schedule, daysOff }: LayoutConfig): boolean {
  const weekday = date.getDay()
  const key = localDateKey(date)
  return weekday === 0 || weekday === 6 || daysOff.includes(key) || (schedule.holidayUntil !== null && key <= schedule.holidayUntil)
}

// Holiday mode is on today
export function onHoliday(schedule: LayoutSchedule, now: Date): boolean {
  return schedule.holidayUntil !== null && localDateKey(now) <= schedule.holidayUntil
}

// The day a moment belongs to: before dayStart it is still the previous
// day's night, so at 1am "tomorrow" is the day that's about to start
export function layoutDay(now: Date, schedule: LayoutSchedule): Date {
  return now.getHours() * 60 + now.getMinutes() < minutesOf(schedule.dayStart) ? addDays(now, -1) : now
}

// The layout for a moment. Before dayStart it is still the previous day's
// night. Evenings and nights follow tomorrow: Friday night is a weekend
// one, Sunday night a weekday one.
export function layoutAt(now: Date, config: LayoutConfig): LayoutKey {
  const { schedule } = config
  const dayStart = minutesOf(schedule.dayStart)
  // Minutes since the layout day began, so times past midnight sort last
  const sinceDayStart = (time: number) => (time - dayStart + 1440) % 1440
  const minute = now.getHours() * 60 + now.getMinutes()
  const day = layoutDay(now, schedule)
  const offToday = isDayOff(day, config)
  const offTomorrow = isDayOff(addDays(day, 1), config)

  const elapsed = sinceDayStart(minute)
  const nightStart = sinceDayStart(minutesOf(offTomorrow ? schedule.lateNightStart : schedule.nightStart))
  const eveningStart = sinceDayStart(minutesOf(schedule.eveningStart))
  if (elapsed >= nightStart) return 'night'
  if (elapsed >= eveningStart) return offTomorrow ? 'weekendEvening' : 'weekdayEvening'
  return offToday ? 'weekendDay' : 'weekday'
}
