import type { FeedSource } from '#shared/types/news'

// Replaces the feed list. Each feed must be a public http(s) URL that
// actually parses as RSS/Atom with at least one item, so a typo can't
// silently empty the News row.
const MAX_LABEL = 40

export default defineEventHandler(async (event): Promise<FeedSource[]> => {
  const body = await readBody<FeedSource[]>(event)
  if (!Array.isArray(body)) throw createError({ statusCode: 400, message: 'Expected a list of feeds' })
  if (body.length > MAX_FEEDS) throw createError({ statusCode: 400, message: `At most ${MAX_FEEDS} feeds` })

  const feeds: FeedSource[] = []
  for (const entry of body) {
    const url = parsePublicUrl(entry?.url).href
    const label = String(entry?.label ?? '').trim().slice(0, MAX_LABEL)
    if (!label) throw createError({ statusCode: 400, message: `Feed ${url} needs a name` })
    if (feeds.some(feed => feed.url === url)) continue

    let items
    try {
      items = await fetchFeed(url)
    }
    catch {
      throw createError({ statusCode: 400, message: `Couldn't load ${url}` })
    }
    if (items.length === 0) throw createError({ statusCode: 400, message: `${url} isn't an RSS or Atom feed` })

    feeds.push({ url, label })
  }

  await saveFeeds(feeds)
  return feeds
})
