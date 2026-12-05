// The summary payload: one catch-up paragraph. Priority phrases are marked
// <em id="…">phrase</em> in `text`, and each id has its context in
// `priorities`. Spec: docs/summary-format.md.
export interface SummaryPriority {
  // What it is, 1 to 4 words ("Dentist", "Electricity bill")
  title: string
  // YYYY-MM-DD, or a local date-time YYYY-MM-DDTHH:mm when it has a time
  when?: string
  // Shown when the phrase is tapped. 25 words at most
  context: string
  // Where it came from ("Family calendar", "Email from Origin")
  source?: string
}

export interface Summary {
  text: string
  priorities: Record<string, SummaryPriority>
}

// A summary published by an agent (MCP set_summary)
export type PublishedSummary = Summary & { generatedAt: string }

// Agent summaries persist across deploys, so one stored in an older format
// can still be in storage. Only render the current shape.
export function isSummary(value: unknown): value is Summary {
  const summary = value as Summary | null
  return typeof summary?.text === 'string' && typeof summary.priorities === 'object' && summary.priorities !== null
}
