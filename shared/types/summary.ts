// The summary payload. Whoever writes it (dummy data now, an agent later)
// picks the layout to suit the content — see docs/summary-format.md.
//
// highlights: prose with inline tags, one paragraph per topic
// list:       an optional short lead, then one tag per item
export type Summary =
  | { layout: 'highlights', paragraphs: string[] }
  | { layout: 'list', lead?: string, items: string[] }

export type SummaryLayout = Summary['layout']

// A summary published by an agent (MCP set_summary)
export type PublishedSummary = Summary & { generatedAt: string }
