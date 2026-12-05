import type { ArrConfigView } from '#shared/types/arr'

// Forgets a Sonarr or Radarr server; its sections leave the Media page
export default defineEventHandler(async (event): Promise<ArrConfigView> => {
  const service = arrServiceParam(event)
  await removeArrConfig(service)
  return await viewArrConfig(service)
})
