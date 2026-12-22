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

// An email that can't wait for the morning. Outside weekday daytime the
// dashboard hides email, so these are the only messages it shows then
// (UrgentEmails.vue). The agent decides from its own mail access.
export interface SummaryUrgentEmail {
  // Who it's from, 1 to 4 words ("Origin Energy")
  from: string
  // What's needed and by when, 25 words at most
  context: string
}

export interface Summary {
  text: string
  priorities: Record<string, SummaryPriority>
  // Usually empty or missing. At most 2
  urgent?: SummaryUrgentEmail[]
}

// A summary published by an agent (MCP set_summary)
export type PublishedSummary = Summary & { generatedAt: string }

// Agent summaries persist across deploys, so one stored in an older format
// can still be in storage. Only render the current shape.
export function isSummary(value: unknown): value is Summary {
  const summary = value as Summary | null
  return typeof summary?.text === 'string' && typeof summary.priorities === 'object' && summary.priorities !== null
}
