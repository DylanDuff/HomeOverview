import type { ArrFeed } from '#shared/types/arr'

// Sonarr / Radarr downloads, upcoming and recent, for the side panel's Media
// page. `?fresh` re-reads both servers (pull to refresh).
export default defineEventHandler(async (event): Promise<ArrFeed> => await (wantsFresh(event) ? refreshArr() : ensureArrFeed()))
