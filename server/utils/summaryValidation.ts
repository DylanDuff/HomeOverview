import type { Summary } from '#shared/types/summary'
import { isPriority, parseSummary, plainText, PRIORITY_RE } from '#shared/utils/summaryParser'

// Checks an agent-written summary against docs/summary-format.md.
//   errors   — the summary is rejected, so a bad run never reaches the screen
//   warnings — style rules; the summary is published, the agent is told

export interface SummaryCheck {
  errors: string[]
  warnings: string[]
}

export const SUMMARY_LIMITS = {
  words: 60,
  sentences: 5,
  priorities: 3,
  contextWords: 25,
  titleWords: 4,
  urgent: 2,
}

const ANY_TAG_RE = /<\/?([a-z][a-z0-9-]*)\b[^>]*>/gi
const WHEN_RE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/

const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length

function isValidWhen(when: string): boolean {
  return WHEN_RE.test(when) && !Number.isNaN(new Date(when.length === 10 ? `${when}T00:00:00` : when).getTime())
}

function checkStyle(text: string, where: string, warnings: string[]) {
  if (/[—–]/.test(text)) warnings.push(`${where}: avoid dashes as punctuation. Use a full stop.`)
  if (text.includes(';')) warnings.push(`${where}: avoid semicolons. Use a full stop.`)
}

export function checkSummary(summary: Summary): SummaryCheck {
  const errors: string[] = []
  const warnings: string[] = []
  const { text, priorities } = summary
  const plain = plainText(text)

  if (!plain.trim()) errors.push('text is empty.')
  if (/\n/.test(text.trim())) errors.push('text must be one paragraph with no line breaks.')

  const strayTags = text.replace(PRIORITY_RE, '$2').match(ANY_TAG_RE)
  if (strayTags) errors.push(`text may only contain <em id="…">phrase</em> tags. Found: ${[...new Set(strayTags)].join(' ')}`)

  const words = wordCount(plain)
  if (words > SUMMARY_LIMITS.words) errors.push(`text is ${words} words. Keep it to ${SUMMARY_LIMITS.words} or fewer.`)
  const sentences = plain.split(/[.!?](?:\s|$)/).filter(part => part.trim()).length
  if (sentences > SUMMARY_LIMITS.sentences) warnings.push(`text has ${sentences} sentences. Aim for ${SUMMARY_LIMITS.sentences} or fewer.`)
  checkStyle(plain, 'text', warnings)

  const used = parseSummary(text).filter(isPriority)
  const usedIds = new Set(used.map(segment => segment.id))
  if (used.length !== usedIds.size) errors.push('each priority id may be marked only once in text.')
  if (usedIds.size > SUMMARY_LIMITS.priorities) errors.push(`${usedIds.size} priority phrases. Use at most ${SUMMARY_LIMITS.priorities}.`)
  for (const segment of used) {
    if (!segment.content) errors.push(`<em id="${segment.id}"> is empty.`)
    if (!priorities[segment.id]) errors.push(`<em id="${segment.id}"> has no entry in priorities.`)
  }

  for (const [id, priority] of Object.entries(priorities)) {
    const where = `priorities.${id}`
    if (!usedIds.has(id)) errors.push(`${where} isn't marked in text. Wrap its phrase in <em id="${id}">…</em> or remove it.`)
    if (!priority.title?.trim()) errors.push(`${where}.title is empty.`)
    else if (wordCount(priority.title) > SUMMARY_LIMITS.titleWords) warnings.push(`${where}.title should be ${SUMMARY_LIMITS.titleWords} words or fewer.`)
    if (!priority.context?.trim()) errors.push(`${where}.context is empty.`)
    else if (wordCount(priority.context) > SUMMARY_LIMITS.contextWords) errors.push(`${where}.context is ${wordCount(priority.context)} words. Keep it to ${SUMMARY_LIMITS.contextWords} or fewer.`)
    if (priority.when && !isValidWhen(priority.when)) errors.push(`${where}.when "${priority.when}" must be YYYY-MM-DD or YYYY-MM-DDTHH:mm.`)
    if (priority.context) checkStyle(priority.context, `${where}.context`, warnings)
  }

  const urgent = summary.urgent ?? []
  if (urgent.length > SUMMARY_LIMITS.urgent) errors.push(`${urgent.length} urgent emails. Use at most ${SUMMARY_LIMITS.urgent}, and only for what can't wait for the morning.`)
  urgent.forEach((email, index) => {
    const where = `urgent[${index}]`
    if (!email.from?.trim()) errors.push(`${where}.from is empty.`)
    else if (wordCount(email.from) > SUMMARY_LIMITS.titleWords) warnings.push(`${where}.from should be ${SUMMARY_LIMITS.titleWords} words or fewer.`)
    if (!email.context?.trim()) errors.push(`${where}.context is empty.`)
    else if (wordCount(email.context) > SUMMARY_LIMITS.contextWords) errors.push(`${where}.context is ${wordCount(email.context)} words. Keep it to ${SUMMARY_LIMITS.contextWords} or fewer.`)
    if (email.context) checkStyle(email.context, `${where}.context`, warnings)
  })

  return { errors, warnings }
}
