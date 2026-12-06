import type { H3Event } from 'h3'

// `?fresh` on a feed route: read the source now instead of returning the
// last poll (the side panel's pull to refresh, useFreshFetch)
export function wantsFresh(event: H3Event): boolean {
  return getQuery(event).fresh !== undefined
}
