import type { SeerrRequest } from '#shared/types/seerr'

// "Season 2", "Seasons 1–3", "Seasons 1, 3, 5"
export function seasonLabel(seasons: number[]): string {
  if (seasons.length === 0) return 'All seasons'
  if (seasons.length === 1) return `Season ${seasons[0]}`
  const consecutive = seasons.every((season, index) => index === 0 || season === seasons[index - 1]! + 1)
  return consecutive ? `Seasons ${seasons[0]}–${seasons.at(-1)}` : `Seasons ${seasons.join(', ')}`
}

// What's being asked for: "Movie · 4K" or "Seasons 1–2"
export function requestKind(request: SeerrRequest): string {
  const kind = request.seasons ? seasonLabel(request.seasons) : 'Movie'
  return request.is4k ? `${kind} · 4K` : kind
}
