import type { TodoItem } from '#shared/types/home'

export type DueTone = 'late' | 'soon' | 'later'

// A to-do's due date as the reminders list shows it: "2 days late",
// "Yesterday", "Today", "Tomorrow", "Thu", "12 Dec". HA sends a date
// (YYYY-MM-DD) or a datetime; only the day matters here.
export function dueLabel(due: string, now: number): { text: string, tone: DueTone } {
  const date = due.slice(0, 10)
  const diff = daysUntil(date, now)
  if (diff < -1) return { text: `${-diff} days late`, tone: 'late' }
  if (diff === -1) return { text: 'Yesterday', tone: 'late' }
  const text = relativeDayLabel(date, now)
  return { text: text.charAt(0).toUpperCase() + text.slice(1), tone: diff <= 1 ? 'soon' : 'later' }
}

// Items with a due date first, soonest first; the rest keep HA's order
// (sort is stable, and ISO dates sort as text)
const UNDATED = '9999'
export function byDueDate(items: TodoItem[]): TodoItem[] {
  return [...items].sort((a, b) => (a.due ?? UNDATED).localeCompare(b.due ?? UNDATED))
}
