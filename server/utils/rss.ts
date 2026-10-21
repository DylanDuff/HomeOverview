import type { RssItem } from '#shared/types/news'

// Fetches and parses an RSS or Atom feed. Server-only: feed URLs come from
// the configured list (server/utils/feedConfig.ts), never straight from a
// request, and are checked with parsePublicUrl before saving.

function extractField(block: string, ...tags: string[]): string {
  for (const tag of tags) {
    const pattern = new RegExp(
      `<${tag}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`,
      'i',
    )
    const m = block.match(pattern)
    if (m?.[1]?.trim()) {
      return m[1].trim()
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
    }
  }
  return ''
}

export function parseRss(xml: string): RssItem[] {
  const items: RssItem[] = []
  const pattern = /<(?:item|entry)[^>]*>([\s\S]*?)<\/(?:item|entry)>/gi
  let m

  while ((m = pattern.exec(xml)) !== null) {
    const block = m[1] ?? ''
    const title = extractField(block, 'title')
    const link = extractField(block, 'link', 'guid')
    const pubDate = extractField(block, 'pubDate', 'published', 'updated', 'dc:date')
    if (title) items.push({ title, link, pubDate })
  }

  return items.slice(0, 15)
}

// Cached per URL for 15 minutes, so the dashboard and agents share fetches
export const fetchFeed = defineCachedFunction(async (url: string): Promise<RssItem[]> => {
  const xml = await $fetch<string>(url, {
    responseType: 'text',
    headers: { 'User-Agent': 'Mozilla/5.0 HomeOverview/1.0' },
    timeout: 8000,
  })
  return parseRss(xml)
}, { maxAge: 60 * 15, name: 'rss', getKey: (url: string) => url })
