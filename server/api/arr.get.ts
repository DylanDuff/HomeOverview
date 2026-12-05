import type { ArrFeed } from '#shared/types/arr'

// Sonarr / Radarr downloads, upcoming and recent, for the side panel's Media page
export default defineEventHandler(async (): Promise<ArrFeed> => await ensureArrFeed())
