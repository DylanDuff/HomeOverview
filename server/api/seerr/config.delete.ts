import type { SeerrConfigView } from '#shared/types/seerr'

// Forgets the Seerr server; the Requests page goes back to its setup hint
export default defineEventHandler(async (): Promise<SeerrConfigView> => {
  await removeSeerrConfig()
  return await viewSeerrConfig()
})
