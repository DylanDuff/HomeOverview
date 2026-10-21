export type TokenType = 'deadline' | 'action' | 'weather-alert' | 'calendar' | 'fyi'

export interface TextSegment {
  type: 'text'
  content: string
}

export interface TokenSegment {
  type: TokenType
  content: string
  date?: string
}

export type SummarySegment = TextSegment | TokenSegment

const TOKEN_RE = /<(deadline|action|weather-alert|calendar|fyi)((?:\s+[^>]*)?)>([\s\S]*?)<\/\1>/g

export function parseSummary(text: string): SummarySegment[] {
  const segments: SummarySegment[] = []
  let lastIndex = 0

  for (const match of text.matchAll(TOKEN_RE)) {
    if (match.index! > lastIndex) {
      segments.push({ type: 'text', content: text.slice(lastIndex, match.index!) })
    }

    const type = match[1] as TokenType
    const attrs = match[2]
    const content = match[3].trim()
    const dateMatch = attrs.match(/date="([^"]+)"/)

    segments.push({ type, content, ...(dateMatch ? { date: dateMatch[1] } : {}) })
    lastIndex = match.index! + match[0].length
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', content: text.slice(lastIndex) })
  }

  return segments
}
