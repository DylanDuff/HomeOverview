// The summary's one tag, shared by the page (rendering) and the server
// (validating what an agent submits via MCP). Spec: docs/summary-format.md.

export interface TextSegment {
  type: 'text'
  content: string
}

// <em id="dentist">the dentist at 3:30</em>
export interface PrioritySegment {
  type: 'priority'
  id: string
  content: string
}

export type SummarySegment = TextSegment | PrioritySegment

export const PRIORITY_RE = /<em\s+id="([^"]+)"\s*>([\s\S]*?)<\/em>/g

export function parseSummary(text: string): SummarySegment[] {
  const segments: SummarySegment[] = []
  let lastIndex = 0

  for (const match of text.matchAll(PRIORITY_RE)) {
    const index = match.index ?? 0
    if (index > lastIndex) segments.push({ type: 'text', content: text.slice(lastIndex, index) })
    segments.push({ type: 'priority', id: match[1]!, content: (match[2] ?? '').trim() })
    lastIndex = index + match[0].length
  }

  if (lastIndex < text.length) segments.push({ type: 'text', content: text.slice(lastIndex) })

  return segments
}

export function isPriority(segment: SummarySegment): segment is PrioritySegment {
  return segment.type === 'priority'
}

// The paragraph as it reads on screen, tags removed
export function plainText(text: string): string {
  return text.replace(PRIORITY_RE, '$2')
}
