// Dummy summary scenarios (see server/api/updates.get.ts). Shared so the
// dashboard's scenario switcher and the API agree on names and order.
// Remove along with the dummy data once an agent supplies the summary.
export const SUMMARY_SCENARIOS = ['morning', 'evening', 'busy', 'quiet', 'alert'] as const

export type SummaryScenario = typeof SUMMARY_SCENARIOS[number]

export function isSummaryScenario(value: unknown): value is SummaryScenario {
  return SUMMARY_SCENARIOS.includes(value as SummaryScenario)
}
