// Sonarr (TV) and Radarr (movies), each optional (Settings > Sonarr & Radarr).
// Shown together on the side panel's Media page. Docs: docs/arr.md.

export const ARR_SERVICES = ['sonarr', 'radarr'] as const

export type ArrService = typeof ARR_SERVICES[number]

// Display name and default port (for the Settings placeholder)
export const ARR_DETAILS: Record<ArrService, { label: string, port: number }> = {
  sonarr: { label: 'Sonarr', port: 8989 },
  radarr: { label: 'Radarr', port: 7878 },
}

export function isArrService(value: unknown): value is ArrService {
  return ARR_SERVICES.includes(value as ArrService)
}

// What every row shows, whichever list it's in
export interface ArrTitle {
  // Unique across both services and stable between reads
  key: string
  service: ArrService
  // The show or movie
  title: string
  // "S02E05 · Pilot", "Season 2 · 10 episodes", or a movie's year
  detail: string | null
  // Our own poster route (/api/arr/poster/...), null when there's none
  posterUrl: string | null
}

export type ArrDownloadState = 'downloading' | 'queued' | 'paused' | 'importing' | 'warning' | 'failed'

// One entry in a service's download queue
export interface ArrDownload extends ArrTitle {
  // 0 to 1
  progress: number
  state: ArrDownloadState
  // Why it's stuck (warning / failed), else null
  message: string | null
  // When the download client expects it done (ISO 8601), else null
  eta: string | null
}

// How an upcoming date was reached: an episode airing, or a movie release
export type ArrRelease = 'airs' | 'cinemas' | 'digital' | 'physical'

// An episode airing or a movie releasing in the next week
export interface ArrUpcoming extends ArrTitle {
  date: string // ISO 8601
  release: ArrRelease
  // Already on disk (a download that beat the air date, or a re-release)
  downloaded: boolean
}

// Something imported into the library lately
export interface ArrRecent extends ArrTitle {
  date: string // ISO 8601
}

export interface ArrServiceStatus {
  // False until the service is saved in Settings
  configured: boolean
  // Why its last check failed, else null
  error: string | null
  checkedAt: string | null
}

export interface ArrFeed {
  services: Record<ArrService, ArrServiceStatus>
  // Downloading first, then by expected finish
  downloads: ArrDownload[]
  // Soonest first
  upcoming: ArrUpcoming[]
  // Newest first
  recent: ArrRecent[]
}

// What Settings sends. A blank or missing apiKey keeps the saved one.
export interface ArrConfigInput {
  url: string
  apiKey?: string
}

// What Settings gets back. Never the key itself.
export interface ArrConfigView {
  // NUXT_EMAIL_KEY is set, so a key can be saved
  keyConfigured: boolean
  url: string | null
  // A saved key exists but can't be decrypted (NUXT_EMAIL_KEY changed)
  keyUnreadable: boolean
}
