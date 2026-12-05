import type { SeerrFeed } from '#shared/types/seerr'

// Pending Seerr requests for the Media page's Requests section
export default defineEventHandler(async (): Promise<SeerrFeed> => await ensureSeerrFeed())
