import type { ArrConfigView } from '#shared/types/arr'

// The saved Sonarr or Radarr address for Settings. Never the API key.
export default defineEventHandler(async (event): Promise<ArrConfigView> => await viewArrConfig(arrServiceParam(event)))
