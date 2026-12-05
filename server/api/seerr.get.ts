import type { SeerrFeed } from '#shared/types/seerr'

// Pending Seerr requests for the side panel's Requests page
export default defineEventHandler(async (): Promise<SeerrFeed> => await ensureSeerrFeed())
