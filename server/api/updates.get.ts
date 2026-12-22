// Placeholder summaries, used until an agent publishes one. Each scenario
// is written the way we'd want the agent to write, and exercises a different
// edge case of the contract. Format reference: docs/summary-format.md.
//
// Pick one with ?summary=<name> on the page or the switcher next to the
// "Latest Updates" heading; default follows time of day.

import { isSummary, type Summary } from '#shared/types/summary'
import { isSummaryScenario, type SummaryScenario } from '#shared/utils/summaryScenarios'

type DateOffset = (days: number, time?: string) => string

// YYYY-MM-DD (or YYYY-MM-DDTHH:mm) for today + offset days, so dates stay
// relative to now
const fromToday: DateOffset = (days, time) => {
  const date = new Date()
  date.setDate(date.getDate() + days)
  const day = date.toLocaleDateString('en-CA')
  return time ? `${day}T${time}` : day
}

// Weekday name for prose, from the same offset as the priority's `when`,
// so the sentence and the context can't disagree
function weekday(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date.toLocaleDateString('en-AU', { weekday: 'long' })
}

// Each scenario follows the rules in docs/summary-format.md
const SCENARIOS: Record<SummaryScenario, (d: DateOffset) => Summary> = {
  // A normal day with three things worth a tap
  morning: d => ({
    text: `You're free until <em id="dentist">the dentist at 3:30</em>. <em id="bill">The electricity bill</em> is due today. Dinner with Sam is tomorrow at 7, and <em id="storms">storms</em> are likely ${weekday(2)} afternoon.`,
    priorities: {
      dentist: { title: 'Dentist', when: d(0, '15:30'), context: 'Check-up and clean with Dr Patel at Penrith Dental. Bring the health fund card.', source: 'Family calendar' },
      bill: { title: 'Electricity bill', when: d(0), context: '$184.20 to Origin for September to November. The pay link is in their email from Tuesday.', source: 'Email from Origin Energy' },
      storms: { title: 'Thunderstorms', when: d(2, '14:00'), context: '70% chance after 2pm, with possible hail. Worth bringing the outdoor cushions in the night before.', source: 'Bureau of Meteorology' },
    },
  }),

  // Evening: looking at tomorrow
  evening: d => ({
    text: `Nothing else on tonight. <em id="gym">Gym class</em> is at 6:30 tomorrow morning, then <em id="dinner">dinner with Sam</em> at 7. An Officeworks delivery is due between 9 and 1.`,
    priorities: {
      gym: { title: 'Gym class', when: d(1, '06:30'), context: 'Strength class at Anytime Fitness Penrith. Pack the towel and water bottle tonight.', source: 'Family calendar' },
      dinner: { title: 'Dinner with Sam', when: d(1, '19:00'), context: 'Booked at Hera in Penrith for two. Sam is driving.', source: 'Family calendar' },
    },
    // One email that can't wait (shown by the evening layouts)
    urgent: [{ from: 'Origin Energy', context: 'The direct debit failed. Pay by tomorrow to avoid a $15 late fee. The pay link is in their email.' }],
  }),

  // Almost nothing: should read as calm, with nothing marked
  quiet: () => ({
    text: 'Nothing scheduled today and no deadlines this week. Bin night is Tuesday.',
    priorities: {},
  }),

  // Severe weather leads
  alert: d => ({
    text: `<em id="storm">Severe storms</em> are forecast for Penrith until 6pm. Move the car under cover and bring the washing in before 2pm. <em id="pickup">School pickup</em> may be affected.`,
    priorities: {
      storm: { title: 'Severe thunderstorm warning', when: d(0), context: 'Large hail and damaging winds are possible from about 2pm. Stay off the roads at the peak if you can.', source: 'Bureau of Meteorology' },
      pickup: { title: 'School pickup', when: d(0, '15:00'), context: 'The school posts any early or delayed release in its app. Check it around 1pm.', source: 'Family calendar' },
    },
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
    if (isSummary(published)) return published
  }
  const scenario = isSummaryScenario(requested) ? requested : defaultScenario()
  // scenario is echoed back so the switcher knows what's showing
  return { ...SCENARIOS[scenario](fromToday), scenario }
})
