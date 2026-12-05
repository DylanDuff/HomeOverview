import type { UnsplashPhoto } from '#shared/types/backdrop'

// Unsplash API calls for background photos (server only; the key stays
// here). Free "demo" keys allow 50 requests an hour: topic mode fetches 30
// photos per call, and Settings searches 24 at a time.
// https://unsplash.com/documentation

const API = 'https://api.unsplash.com'
// Unsplash's guidelines ask for these on every link back to them
const UTM = 'utm_source=homeview&utm_medium=referral'

interface RawPhoto {
  id: string
  urls: { raw: string, thumb: string, small: string }
  alt_description: string | null
  description: string | null
  color: string | null
  user: { name: string, links: { html: string } }
  links: { html: string, download_location: string }
}

function withUtm(url: string): string {
  return `${url}${url.includes('?') ? '&' : '?'}${UTM}`
}

function toPhoto(raw: RawPhoto): UnsplashPhoto {
  return {
    id: raw.id,
    raw: raw.urls.raw,
    thumb: raw.urls.small,
    alt: raw.alt_description ?? raw.description,
    color: raw.color,
    author: raw.user.name,
    authorUrl: withUtm(raw.user.links.html),
    url: withUtm(raw.links.html),
    downloadLocation: raw.links.download_location,
  }
}

// Unsplash's error text where it gives one ("OAuth error: The access token
// is invalid", "Rate Limit Exceeded")
async function unsplash<T>(key: string, path: string, query: Record<string, string | number> = {}): Promise<T> {
  try {
    return await $fetch<T>(path, {
      baseURL: API,
      query,
      headers: { 'Authorization': `Client-ID ${key}`, 'Accept-Version': 'v1' },
      timeout: 10_000,
    }) as T
  }
  catch (failure) {
    const error = failure as { statusCode?: number, data?: { errors?: string[] } | string }
    const detail = typeof error.data === 'string' ? error.data : error.data?.errors?.join(', ')
    if (error.statusCode === 401) throw new Error('Unsplash didn\'t accept the access key.')
    throw new Error(detail ? `Unsplash: ${detail}` : 'Couldn\'t reach Unsplash.')
  }
}

export async function searchUnsplash(key: string, query: string, page = 1): Promise<UnsplashPhoto[]> {
  const result = await unsplash<{ results: RawPhoto[] }>(key, '/search/photos', { query, page, per_page: 24, orientation: 'landscape', content_filter: 'high' })
  return result.results.map(toPhoto)
}

export async function getUnsplashPhoto(key: string, id: string): Promise<UnsplashPhoto> {
  if (!/^[\w-]{1,40}$/.test(id)) throw new Error('That isn\'t an Unsplash photo id.')
  return toPhoto(await unsplash<RawPhoto>(key, `/photos/${id}`))
}

// Up to 30 random landscape photos matching a search
export async function randomUnsplash(key: string, query: string): Promise<UnsplashPhoto[]> {
  const result = await unsplash<RawPhoto[]>(key, '/photos/random', { query, count: 30, orientation: 'landscape', content_filter: 'high' })
  return result.map(toPhoto)
}

// Checks a key before it's saved, with the cheapest call there is
export async function verifyUnsplashKey(key: string): Promise<void> {
  await unsplash(key, '/topics', { per_page: 1 })
}

// "Trigger a download" each time a photo is shown, as the API guidelines
// require. Best effort. Only ever sent to Unsplash's own API host.
export function trackUnsplashView(key: string, photo: UnsplashPhoto): void {
  let url: URL
  try {
    url = new URL(photo.downloadLocation)
  }
  catch {
    return
  }
  if (url.origin !== API) return
  unsplash(key, url.pathname, Object.fromEntries(url.searchParams)).catch(() => {})
}
