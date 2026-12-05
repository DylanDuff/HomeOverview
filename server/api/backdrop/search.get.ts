import type { UnsplashPhoto } from '#shared/types/backdrop'

// Unsplash search for Settings' photo picker: ?q=mountains&page=1
export default defineEventHandler(async (event): Promise<UnsplashPhoto[]> => {
  const { q, page } = getQuery(event)
  const query = String(q ?? '').trim().slice(0, 60)
  if (!query) throw createError({ statusCode: 400, message: 'Enter something to search for.' })
  const key = await requireUnsplashKey()
  try {
    return await searchUnsplash(key, query, Math.max(1, Math.min(50, Number(page) || 1)))
  }
  catch (failure) {
    throw createError({ statusCode: 502, message: (failure as Error).message })
  }
})
