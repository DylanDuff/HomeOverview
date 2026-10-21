// News feeds: the configured sources and the merged items the dashboard shows.

export interface FeedSource {
  url: string
  label: string
}

export interface RssItem {
  title: string
  link: string
  pubDate: string
}

export interface NewsItem extends RssItem {
  source: string // FeedSource label
  timestamp: number // ms, 0 when the feed gave no date
}
