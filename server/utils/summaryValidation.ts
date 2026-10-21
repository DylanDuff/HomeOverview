import type { Summary } from '#shared/types/summary'
import { TOKEN_TYPES, parseListItem, parseSummary, summaryTokens, type TokenSegment } from '#shared/utils/summaryParser'

// Checks an agent-written summary against docs/summary-format.md.
//   errors   — structural; the summary is rejected so the page never breaks
//   warnings — style rules; the summary is published, the agent is told

export interface SummaryCheck {
  errors: string[]
  warnings: string[]
}

const DATED_TYPES = new Set(['calendar', 'deadline', 'weather-alert'])
const MAX_CHIPS = 2
const MAX_LIST_ITEMS = 6
const ANY_TAG_RE = /<([a-z][a-z-]*)\b[^>]*>/gi

function isValidDate(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(new Date(`${date}T00:00:00`).getTime())
}

function checkTags(text: string, where: string, errors: string[]) {
  for (const [, name] of text.matchAll(ANY_TAG_RE)) {
    if (!(TOKEN_TYPES as readonly string[]).includes(name!.toLowerCase())) {
      errors.push(`${where}: unknown tag <${name}>. Allowed: ${TOKEN_TYPES.join(', ')}.`)
    }
  }
}

function checkToken(token: TokenSegment, where: string, errors: string[], warnings: string[]) {
  if (DATED_TYPES.has(token.type) && !token.date) {
    errors.push(`${where}: <${token.type}> "${token.content}" needs a date="YYYY-MM-DD" attribute.`)
  }
  if (token.date && !isValidDate(token.date)) {
    errors.push(`${where}: date "${token.date}" on "${token.content}" isn't a valid YYYY-MM-DD date.`)
  }
  if (token.important && token.content.split(/\s+/).length > 3) {
    warnings.push(`${where}: important chip "${token.content}" should be a 1–3 word label.`)
  }
}

function checkStyle(text: string, where: string, warnings: string[]) {
  const plain = text.replace(ANY_TAG_RE, '')
  if (/—|–/.test(plain)) warnings.push(`${where}: avoid dashes as punctuation. Use a full stop.`)
  if (plain.includes(';')) warnings.push(`${where}: avoid semicolons. Use a full stop.`)
}

export function checkSummary(summary: Summary): SummaryCheck {
  const errors: string[] = []
  const warnings: string[] = []

  if (summary.layout === 'highlights') {
    if (summary.paragraphs.length === 0) errors.push('highlights needs at least one paragraph.')
    summary.paragraphs.forEach((paragraph, i) => {
      const where = `paragraph ${i + 1}`
      checkTags(paragraph, where, errors)
      checkStyle(paragraph, where, warnings)
      for (const segment of parseSummary(paragraph)) {
        if (segment.type !== 'text') checkToken(segment, where, errors, warnings)
      }
      const sentences = paragraph.split(/[.!?](\s|$)/).filter(part => part.trim().length > 1).length
      if (sentences > 3) warnings.push(`${where}: keep paragraphs to 1–3 sentences (has ${sentences}).`)
    })
  } else {
    if (summary.items.length === 0) errors.push('list needs at least one item.')
    if (summary.items.length > MAX_LIST_ITEMS) warnings.push(`list has ${summary.items.length} items. Aim for ${MAX_LIST_ITEMS} or fewer.`)
    if (summary.lead) {
      checkStyle(summary.lead, 'lead', warnings)
      if (ANY_TAG_RE.test(summary.lead)) errors.push('lead must be plain text with no tags.')
      ANY_TAG_RE.lastIndex = 0
    }
    summary.items.forEach((item, i) => {
      const where = `item ${i + 1}`
      checkTags(item, where, errors)
      const token = parseListItem(item)
      if (!token) errors.push(`${where}: must be exactly one tag, e.g. <calendar date="2026-10-24">Gym 6:30am</calendar>.`)
      else checkToken(token, where, errors, warnings)
    })
  }

  const chips = summaryTokens(summary).filter(token => token.important).length
  if (chips > MAX_CHIPS) warnings.push(`${chips} items are marked important. Use at most ${MAX_CHIPS}.`)

  return { errors, warnings }
}
