import type { FeedSource } from '#shared/types/news'

export default defineEventHandler(async (): Promise<FeedSource[]> => await getFeeds())
