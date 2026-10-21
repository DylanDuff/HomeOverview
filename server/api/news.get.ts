import type { NewsItem } from '#shared/types/news'

const MAX_ITEMS = 25

// Latest items across every configured feed, newest first. A feed that
// fails is skipped rather than failing the whole list.
export default defineEventHandler(async (): Promise<NewsItem[]> => {
  const feeds = await getFeeds()
  const results = await Promise.allSettled(feeds.map(async feed =>
    (await fetchFeed(feed.url)).map(item => ({
      ...item,
      source: feed.label,
      timestamp: item.pubDate ? new Date(item.pubDate).getTime() || 0 : 0,
    })),
  ))

  return results
    .filter((result): result is PromiseFulfilledResult<NewsItem[]> => result.status === 'fulfilled')
    .flatMap(result => result.value)
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, MAX_ITEMS)
})
