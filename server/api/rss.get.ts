interface RssItem {
  title: string
  link: string
  pubDate: string
}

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

function parseRss(xml: string): RssItem[] {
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

export default cached(async (event) => {
  const { url } = getQuery(event)

  if (!url || typeof url !== 'string') {
    throw createError({ statusCode: 400, message: 'url query param required' })
  }

  const xml = await $fetch<string>(url, {
    responseType: 'text',
    headers: { 'User-Agent': 'Mozilla/5.0 HomeOverview/1.0' },
  })

  return parseRss(xml)
}, 60 * 15) // 15 minutes
