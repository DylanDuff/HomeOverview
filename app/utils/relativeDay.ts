// Day labels relative to today, shared by the calendar and the summary

// Whole days from today to a YYYY-MM-DD date (negative = past). Pass
// `useDateTime().now` as `from` when the label is SSR-rendered.
export function daysUntil(date: string, from: Date | number = Date.now()): number {
  const target = new Date(`${date}T00:00:00`)
  const today = new Date(from)
  today.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - today.getTime()) / 86_400_000)
}

// today / tomorrow / Thu (within the week) / 2 Nov
export function relativeDayLabel(date: string, from?: Date | number): string {
  const diff = daysUntil(date, from)
  const target = new Date(`${date}T00:00:00`)
  if (diff === 0) return 'today'
  if (diff === 1) return 'tomorrow'
  if (diff > 1 && diff <= 6) return target.toLocaleDateString('en-AU', { weekday: 'short' })
  return target.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })
}

// 3:30pm, or 9am on the hour
export function shortTime(date: Date): string {
  const hours = date.getHours() % 12 || 12
  const minutes = date.getMinutes()
  return `${hours}${minutes ? `:${minutes.toString().padStart(2, '0')}` : ''}${date.getHours() >= 12 ? 'pm' : 'am'}`
}

// YYYY-MM-DD → "today", YYYY-MM-DDTHH:mm → "3:30pm today" / "Mon 2pm"
export function whenLabel(when: string): string {
  const day = relativeDayLabel(when.slice(0, 10))
  if (when.length === 10) return day
  const time = shortTime(new Date(when))
  return day === 'today' || day === 'tomorrow' ? `${time} ${day}` : `${day} ${time}`
}
