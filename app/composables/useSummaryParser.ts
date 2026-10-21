import type { SolarIconName } from '~/utils/solarIcons'
import type { TokenType } from '#shared/utils/summaryParser'

// Parsing lives in shared/ (the server validates agent summaries with it);
// re-exported here for components.
export * from '#shared/utils/summaryParser'

// ── Presentation helpers shared by every layout ────────────────────────────

export const SUMMARY_ICONS: Record<TokenType, SolarIconName> = {
  deadline: 'stopwatch',
  action: 'arrow-right',
  'weather-alert': 'cloud-bolt',
  calendar: 'calendar',
  fyi: 'info-circle',
}

// Whole days from today to a YYYY-MM-DD date (negative = past)
export function daysUntil(date: string): number {
  const target = new Date(`${date}T00:00:00`)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - today.getTime()) / 86_400_000)
}

// today / tomorrow / Thu (within the week) / 2 Nov
export function relativeDayLabel(date: string): string {
  const diff = daysUntil(date)
  const target = new Date(`${date}T00:00:00`)
  if (diff === 0) return 'today'
  if (diff === 1) return 'tomorrow'
  if (diff > 1 && diff <= 6) return target.toLocaleDateString('en-AU', { weekday: 'short' })
  return target.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })
}
