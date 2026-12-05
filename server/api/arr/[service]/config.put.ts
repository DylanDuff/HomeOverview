import type { ArrConfigView } from '#shared/types/arr'

// Saves a Sonarr or Radarr address and key ({ url, apiKey? }) after
// checking them. A blank key keeps the saved one.
export default defineEventHandler(async (event): Promise<ArrConfigView> =>
  await saveArrConfig(arrServiceParam(event), await readBody(event)))
