import type { SeerrFeed } from '#shared/types/seerr'

// Pending Seerr requests for the Media page's Requests section. `?fresh`
// re-reads Seerr (pull to refresh).
export default defineEventHandler(async (event): Promise<SeerrFeed> => await (wantsFresh(event) ? refreshSeerr() : ensureSeerrFeed()))
