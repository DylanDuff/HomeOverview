import type { Summary } from '#shared/types/summary'
import type { SolarIconName } from '~/utils/solarIcons'

export type TokenType = 'deadline' | 'action' | 'weather-alert' | 'calendar' | 'fyi'

export interface TextSegment {
  type: 'text'
  content: string
}

export interface TokenSegment {
  type: TokenType
  content: string
  // YYYY-MM-DD
  date?: string
  // Secondary detail, shown in list rows ("leave by 3:05")
  note?: string
  // Author's call: renders as a chip in highlights, accented in lists
  important: boolean
}

export type SummarySegment = TextSegment | TokenSegment

const TOKEN_RE = /<(deadline|action|weather-alert|calendar|fyi)((?:\s+[^>]*)?)>([\s\S]*?)<\/\1>/g

function attribute(attrs: string, name: string): string | undefined {
  return attrs.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1]
}

export function parseSummary(text: string): SummarySegment[] {
  const segments: SummarySegment[] = []
  let lastIndex = 0

  for (const match of text.matchAll(TOKEN_RE)) {
    const index = match.index ?? 0
    if (index > lastIndex) {
      segments.push({ type: 'text', content: text.slice(lastIndex, index) })
    }

    const attrs = match[2] ?? ''
    const date = attribute(attrs, 'date')
    const note = attribute(attrs, 'note')
    segments.push({
      type: match[1] as TokenType,
      content: (match[3] ?? '').trim(),
      important: /\bimportant\b/.test(attrs),
      ...(date ? { date } : {}),
      ...(note ? { note } : {}),
    })
    lastIndex = index + match[0].length
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', content: text.slice(lastIndex) })
  }

  return segments
}

function isToken(segment: SummarySegment): segment is TokenSegment {
  return segment.type !== 'text'
}

// List items are one tag each; anything else in the string is ignored
export function parseListItem(item: string): TokenSegment | null {
  return parseSummary(item).find(isToken) ?? null
}

// Every tagged item in a summary regardless of layout (e.g. header counts)
export function summaryTokens(summary: Summary): TokenSegment[] {
  return summary.layout === 'highlights'
    ? summary.paragraphs.flatMap(paragraph => parseSummary(paragraph)).filter(isToken)
    : summary.items.map(parseListItem).filter(item => item !== null)
}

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
