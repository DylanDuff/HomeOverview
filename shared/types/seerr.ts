// Media requests waiting for approval on the household's Seerr server
// (Settings > Media). Shown on the Media page's Requests section.

export type SeerrMediaType = 'movie' | 'tv'

export interface SeerrRequest {
  // Seerr's request id, used to approve or decline it
  id: number
  type: SeerrMediaType
  title: string
  year: string | null
  // TMDB poster, null when the title has none
  posterUrl: string | null
  overview: string | null
  // Requested seasons (TV only), null for movies
  seasons: number[] | null
  is4k: boolean
  requestedBy: string
  requestedAt: string // ISO 8601
}

export interface SeerrFeed {
  // Pending requests, newest first
  requests: SeerrRequest[]
  // False until a server is saved, so the page can say how to start
  configured: boolean
  // Why the last check failed (server down, key revoked), else null
  error: string | null
  checkedAt: string | null
}

// What Approve and Decline send (POST /api/seerr/requests/:id)
export type SeerrDecision = 'approve' | 'decline'

// What Settings sends. A blank or missing apiKey keeps the saved one.
export interface SeerrConfigInput {
  url: string
  apiKey?: string
}

// What Settings gets back. Never the key itself.
export interface SeerrConfigView {
  // NUXT_EMAIL_KEY is set, so a key can be saved
  keyConfigured: boolean
  url: string | null
  // A saved key exists but can't be decrypted (NUXT_EMAIL_KEY changed)
  keyUnreadable: boolean
}
