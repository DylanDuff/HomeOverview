import type { SeerrConfigView } from '#shared/types/seerr'

// Forgets the Seerr server; its Requests section leaves the Media page
export default defineEventHandler(async (): Promise<SeerrConfigView> => {
  await removeSeerrConfig()
  return await viewSeerrConfig()
})
