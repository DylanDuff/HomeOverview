// Placeholder summaries, used until an agent publishes one. Each scenario
// is written the way we'd want the agent to write, and exercises a different
// layout/contract edge case. Format reference: docs/summary-format.md.
//
// Pick one with ?summary=<name> on the page or the switcher next to the
// "Latest Updates" heading; default follows time of day.

import type { Summary } from '#shared/types/summary'
import { isSummaryScenario, type SummaryScenario } from '#shared/utils/summaryScenarios'

type DateOffset = (days: number) => string

// YYYY-MM-DD for today + offset days, so chip dates stay relative to now
const fromToday: DateOffset = (days) => {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date.toLocaleDateString('en-CA')
}

// Each scenario follows the rules in docs/summary-format.md and picks the
// layout its content suits: narrative → highlights, many discrete items → list.
// Weekday name for prose, from the same offset as the tag's date attribute,
// so the sentence and the chip can't disagree
function weekday(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date.toLocaleDateString('en-AU', { weekday: 'long' })
}

const SCENARIOS: Record<SummaryScenario, (d: DateOffset) => Summary> = {
  // Narrative day with one thing worth flagging; a paragraph per topic
  morning: d => ({
    layout: 'highlights',
    paragraphs: [
      `You've got <calendar date="${d(0)}">the dentist at 3:30pm</calendar>. Leave by 3:05 to beat school traffic on Mulgoa Rd.`,
      `The <deadline date="${d(3)}">lease renewal</deadline> is due ${weekday(3)}. The form is attached to the property manager's email.`,
      `Light rain clears by about 10am. <weather-alert important date="${d(2)}">Thunderstorms</weather-alert> are likely in the afternoon. <action>Bring the outdoor cushions in</action> the night before.`,
      `The <fyi>red bin</fyi> goes out tonight.`,
    ],
  }),

  // Mostly discrete items for tomorrow → list
  evening: d => ({
    layout: 'list',
    lead: 'An early start tomorrow. One bill to sort before bed.',
    items: [
      `<action important date="${d(0)}" note="$184.20">Pay electricity bill</action>`,
      `<calendar date="${d(1)}" note="Leave by 6:10">Gym class 6:30am</calendar>`,
      `<calendar date="${d(1)}" note="Penrith">Dinner with Sam 7pm</calendar>`,
      `<fyi date="${d(1)}" note="Between 9 and 1">Officeworks delivery</fyi>`,
    ],
  }),

  // Stress test: lots of items, far-off dates
  busy: d => ({
    layout: 'list',
    lead: 'Packed day. About an hour free for lunch.',
    items: [
      `<deadline important date="${d(0)}" note="Lodge by 11:59pm">BAS lodgement</deadline>`,
      `<action important date="${d(0)}" note="Before the client review">Reply to Jess</action>`,
      `<calendar date="${d(0)}">Standup 9:15am</calendar>`,
      `<calendar date="${d(0)}">Client review 11am</calendar>`,
      `<calendar date="${d(0)}" note="Leave by 3:05">Dentist 3:30pm</calendar>`,
      `<deadline date="${d(3)}" note="Form in email">Lease renewal</deadline>`,
      `<weather-alert date="${d(4)}" note="39° forecast">Heatwave</weather-alert>`,
      `<action note="Before the heatwave">Book aircon service</action>`,
      `<deadline date="${d(12)}">Car rego</deadline>`,
    ],
  }),

  // Almost nothing: should read as calm
  quiet: () => ({
    layout: 'highlights',
    paragraphs: [`Nothing scheduled today and no deadlines this week. <fyi>Bin night</fyi> is Tuesday.`],
  }),

  // Severe weather leads
  alert: d => ({
    layout: 'highlights',
    paragraphs: [
      `<weather-alert important date="${d(0)}">Severe storms</weather-alert> are forecast for Penrith until 6pm. Large hail and damaging winds are possible.`,
      `<action>Move the car under cover</action> and <action>bring the washing in</action> before 2pm.`,
      `<calendar date="${d(0)}">School pickup at 3pm</calendar> may be affected. Check the school's app around 1.`,
    ],
  }),
}

function defaultScenario(): SummaryScenario {
  const hour = new Date().getHours()
  return hour >= 5 && hour < 15 ? 'morning' : 'evening'
}

// An agent-published summary (MCP set_summary) wins. Dummy scenarios are
// the fallback, or shown on request via ?summary=<name> for layout testing.
export default defineEventHandler(async (event) => {
  const requested = getQuery(event).summary
  if (!isSummaryScenario(requested)) {
    const published = await getPublishedSummary()
    if (published) return published
  }
  const scenario = isSummaryScenario(requested) ? requested : defaultScenario()
  // scenario is echoed back so the switcher knows what's showing
  return { ...SCENARIOS[scenario](fromToday), scenario }
})
