import type { FeedSource } from '#shared/types/news'

// The household's news feeds, shared by every device. Stored via Nitro
// storage (the `config` mount); editing it tells open dashboards to reload
// News over the live stream.

const DEFAULT_FEEDS: FeedSource[] = [
  { url: 'http://www.abc.net.au/news/feed/51120/rss.xml', label: 'ABC News' },
  { url: 'https://hnrss.org/frontpage', label: 'Hacker News' },
  { url: 'https://www.westernweekender.com.au/feed/', label: 'The Western Weekender' },
]

export const MAX_FEEDS = 10

export async function getFeeds(): Promise<FeedSource[]> {
  return (await useStorage('config').getItem<FeedSource[]>('feeds')) ?? DEFAULT_FEEDS
}

export async function saveFeeds(feeds: FeedSource[]): Promise<void> {
  await useStorage('config').setItem('feeds', feeds)
  publishHomeUpdate({ kind: 'news' })
}
