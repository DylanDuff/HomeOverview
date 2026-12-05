import { ARR_DETAILS, ARR_SERVICES, type ArrDownload, type ArrDownloadState, type ArrFeed, type ArrRecent, type ArrRelease, type ArrService, type ArrServiceStatus, type ArrTitle, type ArrUpcoming } from '#shared/types/arr'

// Sonarr and Radarr over their v3 REST APIs (https://sonarr.tv/docs/api/,
// https://radarr.video/docs/api/). Polls each saved server's queue, the
// coming week's calendar and recent imports, merges them into one ArrFeed
// and pushes an `{ kind: 'arr' }` HomeUpdate when it changes. Read-only.
// Docs: docs/arr.md.

const POLL_MS = 60_000
const TIMEOUT_MS = 10_000
const QUEUE_SIZE = 50
const HISTORY_SIZE = 40
const RECENT_LIMIT = 12
const UPCOMING_LIMIT = 20
const UPCOMING_DAYS = 7
// Include things that aired earlier today
const UPCOMING_LOOKBACK_MS = 6 * 3_600_000
// History event "downloadFolderImported", the same number in both
const IMPORTED_EVENT = 3

// The parts of the responses we read
interface RawImage { coverType: string }
interface RawSeries { title: string, images?: RawImage[] }
interface RawEpisode {
  id: number
  seriesId: number
  seasonNumber: number
  episodeNumber: number
  title?: string
  airDateUtc?: string
  hasFile?: boolean
  series?: RawSeries
}
interface RawMovie {
  id: number
  title: string
  year?: number
  images?: RawImage[]
  inCinemas?: string
  digitalRelease?: string
  physicalRelease?: string
  hasFile?: boolean
}
// Queue and history records share these
interface RawRecord {
  id: number
  downloadId?: string
  seriesId?: number
  series?: RawSeries
  episode?: RawEpisode
  movieId?: number
  movie?: RawMovie
}
interface RawQueueRecord extends RawRecord {
  title?: string
  size: number
  sizeleft: number
  status: string
  trackedDownloadStatus?: string
  trackedDownloadState?: string
  statusMessages?: { title?: string, messages?: string[] }[]
  errorMessage?: string
  estimatedCompletionTime?: string
}
interface RawHistoryRecord extends RawRecord {
  date: string
}

// ── Talking to a server ─────────────────────────────────────────────────

function statusOf(failure: unknown): number | undefined {
  return (failure as { statusCode?: number } | null)?.statusCode
}

function failureMessage(failure: unknown, connection: ArrConnection): string {
  const { label } = ARR_DETAILS[connection.service]
  const status = statusOf(failure)
  if (status === 401 || status === 403) return `${label} rejected the API key.`
  if (status) return `${label} answered with an error (${status}).`
  return `Can't reach ${label} at ${connection.url}.`
}

type Query = Record<string, string | number | boolean | number[]>

async function arrFetch<T>(connection: ArrConnection, path: string, query?: Query): Promise<T> {
  // Cast: Nitro types $fetch for its own routes, not an outside server
  return await $fetch<T>(`${connection.url}/api/v3${path}`, {
    query,
    headers: { 'X-Api-Key': connection.apiKey, 'Accept': 'application/json' },
    timeout: TIMEOUT_MS,
    retry: 0,
  }) as T
}

// Settings calls this before saving: the address answers, the key works,
// and it's the right app (Radarr's address in the Sonarr slot says so)
export async function verifyArrConnection(connection: ArrConnection): Promise<void> {
  let appName: string | undefined
  try {
    appName = (await arrFetch<{ appName?: string }>(connection, '/system/status')).appName
  }
  catch (failure) {
    throw createError({ statusCode: 400, message: failureMessage(failure, connection) })
  }
  const expected = ARR_DETAILS[connection.service].label
  if (appName && appName.toLowerCase() !== connection.service) {
    throw createError({ statusCode: 400, message: `That address is ${appName}, not ${expected}.` })
  }
}

// Posters come through our own route (server/api/arr/poster), so the page
// needs neither the key nor the server's address, and gets a small image
export async function fetchArrPoster(service: ArrService, id: number): Promise<{ body: ArrayBuffer, type: string } | null> {
  const connection = await getArrConnection(service)
  if (!connection) return null
  try {
    const response = await $fetch.raw<ArrayBuffer>(`${connection.url}/api/v3/mediacover/${id}/poster-250.jpg`, {
      headers: { 'X-Api-Key': connection.apiKey },
      responseType: 'arrayBuffer',
      timeout: TIMEOUT_MS,
      retry: 0,
    })
    if (!response._data) return null
    return { body: response._data, type: response.headers.get('content-type') ?? 'image/jpeg' }
  }
  catch {
    return null
  }
}

// ── Mapping ─────────────────────────────────────────────────────────────

function posterUrl(service: ArrService, id: number | undefined, images: RawImage[] | undefined): string | null {
  if (id === undefined || !images?.some(image => image.coverType === 'poster')) return null
  return `/api/arr/poster/${service}/${id}`
}

const pad = (value: number) => String(value).padStart(2, '0')

// "S02E05 · Pilot" (Sonarr says "TBA" until a title is known)
function episodeLabel(episode: RawEpisode): string {
  const code = `S${pad(episode.seasonNumber)}E${pad(episode.episodeNumber)}`
  return episode.title && episode.title !== 'TBA' ? `${code} · ${episode.title}` : code
}

// The show or movie behind a queue or history record. `count` > 1 is a
// season pack, which Sonarr reports once per episode.
function describe(service: ArrService, record: RawRecord, count: number): Omit<ArrTitle, 'key'> {
  if (service === 'sonarr') {
    const episode = record.episode
    let detail: string | null = null
    if (episode) detail = count > 1 ? `Season ${episode.seasonNumber} · ${count} episodes` : episodeLabel(episode)
    return {
      service,
      title: record.series?.title ?? 'Unknown show',
      detail,
      posterUrl: posterUrl(service, record.seriesId, record.series?.images),
    }
  }
  return {
    service,
    title: record.movie?.title ?? 'Unknown movie',
    detail: record.movie?.year ? String(record.movie.year) : null,
    posterUrl: posterUrl(service, record.movieId, record.movie?.images),
  }
}

// One entry per download: a season pack's episodes share a downloadId
function groupByDownload<T extends RawRecord>(records: T[]): { first: T, count: number }[] {
  const groups = new Map<string, { first: T, count: number }>()
  for (const record of records) {
    const key = record.downloadId ?? `id:${record.id}`
    const group = groups.get(key)
    if (group) group.count++
    else groups.set(key, { first: record, count: 1 })
  }
  return [...groups.values()]
}

function downloadState(raw: RawQueueRecord): { state: ArrDownloadState, message: string | null } {
  const reason = raw.errorMessage || raw.statusMessages?.flatMap(entry => entry.messages ?? []).find(Boolean) || null
  const tracked = raw.trackedDownloadState
  if (raw.status === 'failed' || tracked === 'failed' || tracked === 'failedPending') {
    return { state: 'failed', message: reason ?? 'The download failed.' }
  }
  if (raw.status === 'downloadClientUnavailable') return { state: 'warning', message: 'The download client isn\'t answering.' }
  if (tracked === 'importBlocked' || raw.status === 'warning' || raw.trackedDownloadStatus === 'warning' || raw.trackedDownloadStatus === 'error') {
    return { state: 'warning', message: reason ?? 'Needs attention.' }
  }
  if (tracked === 'importPending' || tracked === 'importing' || raw.status === 'completed') return { state: 'importing', message: null }
  if (raw.status === 'paused') return { state: 'paused', message: null }
  if (raw.status === 'queued' || raw.status === 'delay') return { state: 'queued', message: null }
  return { state: 'downloading', message: null }
}

const RECORD_QUERY: Record<ArrService, Query> = {
  sonarr: { includeSeries: true, includeEpisode: true },
  radarr: { includeMovie: true },
}

async function fetchDownloads(connection: ArrConnection): Promise<ArrDownload[]> {
  const { service } = connection
  const { records } = await arrFetch<{ records: RawQueueRecord[] }>(connection, '/queue', {
    page: 1,
    pageSize: QUEUE_SIZE,
    ...RECORD_QUERY[service],
  })
  return groupByDownload(records).map(({ first, count }): ArrDownload => ({
    key: `${service}:queue:${first.downloadId ?? first.id}`,
    ...describe(service, first, count),
    progress: first.size > 0 ? Math.min(1, Math.max(0, 1 - first.sizeleft / first.size)) : 0,
    ...downloadState(first),
    eta: first.estimatedCompletionTime ?? null,
  }))
}

async function fetchRecent(connection: ArrConnection): Promise<ArrRecent[]> {
  const { service } = connection
  const { records } = await arrFetch<{ records: RawHistoryRecord[] }>(connection, '/history', {
    page: 1,
    pageSize: HISTORY_SIZE,
    sortKey: 'date',
    sortDirection: 'descending',
    eventType: [IMPORTED_EVENT],
    ...RECORD_QUERY[service],
  })
  return groupByDownload(records).map(({ first, count }): ArrRecent => ({
    key: `${service}:history:${first.downloadId ?? first.id}`,
    ...describe(service, first, count),
    date: first.date,
  }))
}

// The earliest of a movie's release dates that falls in the window
function movieRelease(movie: RawMovie, start: number, end: number): { date: string, release: ArrRelease } | null {
  const dates: [string | undefined, ArrRelease][] = [
    [movie.inCinemas, 'cinemas'],
    [movie.digitalRelease, 'digital'],
    [movie.physicalRelease, 'physical'],
  ]
  let best: { date: string, release: ArrRelease } | null = null
  for (const [date, release] of dates) {
    const time = date ? Date.parse(date) : Number.NaN
    if (!(time >= start && time <= end)) continue
    if (!best || time < Date.parse(best.date)) best = { date: date!, release }
  }
  return best
}

async function fetchUpcoming(connection: ArrConnection): Promise<ArrUpcoming[]> {
  const { service } = connection
  const start = Date.now() - UPCOMING_LOOKBACK_MS
  const end = Date.now() + UPCOMING_DAYS * 86_400_000
  const window = { start: new Date(start).toISOString(), end: new Date(end).toISOString() }

  if (service === 'sonarr') {
    const episodes = await arrFetch<RawEpisode[]>(connection, '/calendar', { ...window, includeSeries: true })
    return episodes.filter(episode => episode.airDateUtc).map((episode): ArrUpcoming => ({
      key: `sonarr:episode:${episode.id}`,
      service,
      title: episode.series?.title ?? 'Unknown show',
      detail: episodeLabel(episode),
      posterUrl: posterUrl(service, episode.seriesId, episode.series?.images),
      date: episode.airDateUtc!,
      release: 'airs',
      downloaded: episode.hasFile ?? false,
    }))
  }

  const movies = await arrFetch<RawMovie[]>(connection, '/calendar', window)
  return movies.flatMap((movie): ArrUpcoming[] => {
    const release = movieRelease(movie, start, end)
    if (!release) return []
    return [{
      key: `radarr:movie:${movie.id}`,
      service,
      title: movie.title,
      detail: movie.year ? String(movie.year) : null,
      posterUrl: posterUrl(service, movie.id, movie.images),
      ...release,
      downloaded: movie.hasFile ?? false,
    }]
  })
}

// ── Sync ────────────────────────────────────────────────────────────────

interface ServiceState {
  status: ArrServiceStatus
  downloads: ArrDownload[]
  upcoming: ArrUpcoming[]
  recent: ArrRecent[]
}

const EMPTY_SERVICE: ServiceState = {
  status: { configured: false, error: null, checkedAt: null },
  downloads: [],
  upcoming: [],
  recent: [],
}

function emptyStates(): Record<ArrService, ServiceState> {
  return { sonarr: EMPTY_SERVICE, radarr: EMPTY_SERVICE }
}

let states = emptyStates()
let feed: ArrFeed = mergeFeed(states)
// False until the first read after a (re)start
let loaded = false
// What screens last heard, minus timestamps, so only changes go out
let published = ''
let pollTimer: ReturnType<typeof setInterval> | null = null
let inFlight: Promise<ArrFeed> | null = null

// A failed read keeps that service's last lists, so a blip doesn't empty
// the page, and doesn't hold back the other service
async function readService(service: ArrService, previous: ServiceState): Promise<ServiceState> {
  if (!(await getArrConfig(service))) return EMPTY_SERVICE
  const connection = await getArrConnection(service)
  if (!connection) {
    return { ...previous, status: { ...previous.status, configured: true, error: 'The saved API key can\'t be read (NUXT_EMAIL_KEY changed?). Enter it again in Settings.' } }
  }
  try {
    const [downloads, upcoming, recent] = await Promise.all([
      fetchDownloads(connection),
      fetchUpcoming(connection),
      fetchRecent(connection),
    ])
    return { status: { configured: true, error: null, checkedAt: new Date().toISOString() }, downloads, upcoming, recent }
  }
  catch (failure) {
    return { ...previous, status: { ...previous.status, configured: true, error: failureMessage(failure, connection) } }
  }
}

const STATE_ORDER: ArrDownloadState[] = ['downloading', 'importing', 'warning', 'queued', 'paused', 'failed']

function mergeFeed(next: Record<ArrService, ServiceState>): ArrFeed {
  const all = ARR_SERVICES.map(service => next[service])
  const byDate = (a: { date: string }, b: { date: string }) => Date.parse(a.date) - Date.parse(b.date)
  return {
    services: { sonarr: next.sonarr.status, radarr: next.radarr.status },
    downloads: all.flatMap(state => state.downloads).sort((a, b) =>
      STATE_ORDER.indexOf(a.state) - STATE_ORDER.indexOf(b.state)
      || (a.eta ? Date.parse(a.eta) : Infinity) - (b.eta ? Date.parse(b.eta) : Infinity)),
    upcoming: all.flatMap(state => state.upcoming).sort(byDate).slice(0, UPCOMING_LIMIT),
    recent: all.flatMap(state => state.recent).sort((a, b) => byDate(b, a)).slice(0, RECENT_LIMIT),
  }
}

// null until the first read, so the stream's snapshot can't send empty
// lists before the servers have answered
export function currentArrFeed(): ArrFeed | null {
  return loaded ? feed : null
}

// Re-reads both servers and broadcasts if anything changed. Calls that
// overlap share one read.
export function refreshArr(): Promise<ArrFeed> {
  inFlight ??= readFeed().finally(() => { inFlight = null })
  return inFlight
}

async function readFeed(): Promise<ArrFeed> {
  const read = await Promise.all(ARR_SERVICES.map(service => readService(service, states[service])))
  states = { sonarr: read[0]!, radarr: read[1]! }
  feed = mergeFeed(states)
  loaded = true
  // ETAs and check times drift every read; only real changes go out
  const signature = JSON.stringify({
    ...feed,
    services: ARR_SERVICES.map(service => ({ ...feed.services[service], checkedAt: null })),
    downloads: feed.downloads.map(item => ({ ...item, eta: null, progress: Math.round(item.progress * 100) })),
  })
  if (signature !== published) {
    published = signature
    publishHomeUpdate({ kind: 'arr', feed })
  }
  return feed
}

// GET /api/arr: the first call after a start waits for a read, so SSR
// doesn't render an empty page
export async function ensureArrFeed(): Promise<ArrFeed> {
  return loaded ? feed : await refreshArr()
}

export function stopArrSync(): void {
  if (pollTimer) clearInterval(pollTimer)
  pollTimer = null
}

// Polls while either server is saved; Settings restarts it after a change
export async function restartArrSync(): Promise<void> {
  stopArrSync()
  await inFlight?.catch(() => {})
  states = emptyStates()
  loaded = false
  await refreshArr()
  stopArrSync()
  if (ARR_SERVICES.some(service => feed.services[service].configured)) {
    pollTimer = setInterval(() => { refreshArr().catch(() => {}) }, POLL_MS)
  }
}
