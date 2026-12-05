import type { SeerrDecision, SeerrFeed, SeerrMediaType, SeerrRequest } from '#shared/types/seerr'

// Seerr (successor to Overseerr / Jellyseerr) over its REST API, v1:
// https://docs.seerr.dev/api/seerr-api/. Polls the pending requests and
// pushes a `{ kind: 'seerr' }` HomeUpdate when they change, so every screen
// stays in step. Approve / decline go through here too. Docs: docs/seerr.md.

const POLL_MS = 60_000
const TIMEOUT_MS = 10_000
const MAX_REQUESTS = 50
const POSTER_BASE = 'https://image.tmdb.org/t/p/w185'
// Seerr permission bits that may approve requests
const ADMIN = 2
const MANAGE_REQUESTS = 16

// The parts of Seerr's responses we read
interface RawUser {
  displayName?: string
  username?: string | null
  plexUsername?: string | null
  jellyfinUsername?: string | null
  email?: string
  permissions?: number
}

interface RawRequest {
  id: number
  type: SeerrMediaType
  is4k?: boolean
  createdAt: string
  media: { tmdbId: number }
  seasons?: { seasonNumber: number }[]
  requestedBy?: RawUser
}

interface RawDetails {
  title?: string // movies
  name?: string // TV
  releaseDate?: string
  firstAirDate?: string
  posterPath?: string | null
  overview?: string
}

type TitleDetails = Pick<SeerrRequest, 'title' | 'year' | 'posterUrl' | 'overview'>

// HTTP status of a failed $fetch, undefined when Seerr didn't answer
function statusOf(failure: unknown): number | undefined {
  return (failure as { statusCode?: number } | null)?.statusCode
}

function failureMessage(failure: unknown, url: string): string {
  const status = statusOf(failure)
  if (status === 401 || status === 403) return 'Seerr rejected the API key.'
  if (status) return `Seerr answered with an error (${status}).`
  return `Can't reach Seerr at ${url}.`
}

async function seerrFetch<T>(connection: SeerrConnection, path: string, method: 'GET' | 'POST' = 'GET'): Promise<T> {
  // Cast: Nitro types $fetch for its own routes, not an outside server
  return await $fetch<T>(`${connection.url}/api/v1${path}`, {
    method,
    headers: { 'X-Api-Key': connection.apiKey, 'Accept': 'application/json' },
    timeout: TIMEOUT_MS,
    retry: 0,
  }) as T
}

// Settings calls this before saving: the address answers, the key works and
// its user may approve requests (the API key acts as the admin, normally)
export async function verifySeerrConnection(connection: SeerrConnection): Promise<void> {
  let user: RawUser
  try {
    user = await seerrFetch<RawUser>(connection, '/auth/me')
  }
  catch (failure) {
    throw createError({ statusCode: 400, message: failureMessage(failure, connection.url) })
  }
  const permissions = user.permissions ?? 0
  if (!(permissions & (ADMIN | MANAGE_REQUESTS))) {
    throw createError({ statusCode: 400, message: 'That key\'s user isn\'t allowed to approve requests.' })
  }
}

// Titles and posters aren't in the request list, so each title is looked up
// once. Keyed by type and TMDB id; cleared now and then to stay small.
const detailsCache = new Map<string, TitleDetails>()

async function titleDetails(connection: SeerrConnection, type: SeerrMediaType, tmdbId: number): Promise<TitleDetails> {
  const key = `${type}:${tmdbId}`
  const cached = detailsCache.get(key)
  if (cached) return cached
  const raw = await seerrFetch<RawDetails>(connection, `/${type}/${tmdbId}`)
  const details: TitleDetails = {
    title: raw.title ?? raw.name ?? 'Untitled',
    year: (raw.releaseDate ?? raw.firstAirDate)?.slice(0, 4) || null,
    posterUrl: raw.posterPath ? `${POSTER_BASE}${raw.posterPath}` : null,
    overview: raw.overview?.trim() || null,
  }
  if (detailsCache.size > 500) detailsCache.clear()
  detailsCache.set(key, details)
  return details
}

function userName(user: RawUser | undefined): string {
  return user?.displayName || user?.username || user?.plexUsername || user?.jellyfinUsername || user?.email || 'Someone'
}

async function fetchPendingRequests(connection: SeerrConnection): Promise<SeerrRequest[]> {
  const { results } = await seerrFetch<{ results: RawRequest[] }>(
    connection,
    `/request?filter=pending&take=${MAX_REQUESTS}&sort=added&sortDirection=desc`,
  )
  return await Promise.all(results.map(async (raw): Promise<SeerrRequest> => {
    // A title that won't load still shows, so it can be dealt with
    const details = await titleDetails(connection, raw.type, raw.media.tmdbId)
      .catch((): TitleDetails => ({ title: `TMDB ${raw.media.tmdbId}`, year: null, posterUrl: null, overview: null }))
    return {
      id: raw.id,
      type: raw.type,
      ...details,
      seasons: raw.type === 'tv' ? (raw.seasons ?? []).map(season => season.seasonNumber).sort((a, b) => a - b) : null,
      is4k: raw.is4k ?? false,
      requestedBy: userName(raw.requestedBy),
      requestedAt: raw.createdAt,
    }
  }))
}

// ── Sync ────────────────────────────────────────────────────────────────

const EMPTY_FEED: SeerrFeed = { requests: [], configured: false, error: null, checkedAt: null }

let feed: SeerrFeed = EMPTY_FEED
// False until the first read after a (re)start
let loaded = false
// What screens last heard, minus the timestamp, so only changes go out
let published = ''
let pollTimer: ReturnType<typeof setInterval> | null = null
let inFlight: Promise<SeerrFeed> | null = null

// null until the first read, so the stream's snapshot can't send an empty
// list before Seerr has answered
export function currentSeerrFeed(): SeerrFeed | null {
  return loaded ? feed : null
}

// Re-reads the pending list and broadcasts it if anything changed. Calls
// that overlap share one read.
export function refreshSeerr(): Promise<SeerrFeed> {
  inFlight ??= readFeed().finally(() => { inFlight = null })
  return inFlight
}

async function readFeed(): Promise<SeerrFeed> {
  const config = await getSeerrConfig()
  const connection = await getSeerrConnection()
  let next: SeerrFeed
  if (!config) next = EMPTY_FEED
  else if (!connection) next = { ...feed, configured: true, error: 'The saved API key can\'t be read (NUXT_EMAIL_KEY changed?). Enter it again in Settings.' }
  else {
    try {
      next = { requests: await fetchPendingRequests(connection), configured: true, error: null, checkedAt: new Date().toISOString() }
    }
    catch (failure) {
      // Keep the last list so a blip doesn't empty the page
      next = { ...feed, configured: true, error: failureMessage(failure, connection.url) }
    }
  }

  feed = next
  loaded = true
  const signature = JSON.stringify({ ...feed, checkedAt: null })
  if (signature !== published) {
    published = signature
    publishHomeUpdate({ kind: 'seerr', feed })
  }
  return feed
}

// A read that starts now, not one already under way that might predate a
// change (an approval, a new server)
async function freshRead(): Promise<SeerrFeed> {
  await inFlight?.catch(() => {})
  return await refreshSeerr()
}

// GET /api/seerr: the first call after a start waits for a read, so SSR
// doesn't render an empty page
export async function ensureSeerrFeed(): Promise<SeerrFeed> {
  return loaded ? feed : await refreshSeerr()
}

export function stopSeerrSync(): void {
  if (pollTimer) clearInterval(pollTimer)
  pollTimer = null
}

// Polls while a server is saved; Settings restarts it after a change
export async function restartSeerrSync(): Promise<void> {
  stopSeerrSync()
  await inFlight?.catch(() => {})
  detailsCache.clear()
  feed = EMPTY_FEED
  loaded = false
  await freshRead()
  stopSeerrSync()
  if (feed.configured) pollTimer = setInterval(() => { refreshSeerr().catch(() => {}) }, POLL_MS)
}

export async function decideSeerrRequest(id: number, decision: SeerrDecision): Promise<SeerrFeed> {
  const connection = await getSeerrConnection()
  if (!connection) throw createError({ statusCode: 409, message: 'Seerr isn\'t set up. Add it in Settings.' })
  try {
    await seerrFetch(connection, `/request/${id}/${decision}`, 'POST')
  }
  catch (failure) {
    await freshRead()
    const status = statusOf(failure)
    // Seerr only changes pending requests: someone got there first
    if (status === 409 || status === 404) throw createError({ statusCode: 409, message: 'That request was already dealt with.' })
    throw createError({ statusCode: 502, message: failureMessage(failure, connection.url) })
  }
  return await freshRead()
}
