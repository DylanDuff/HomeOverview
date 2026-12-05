import type { SeerrConfigView } from '#shared/types/seerr'

// Saves Seerr's address and key ({ url, apiKey? }) after checking them.
// A blank key keeps the saved one.
export default defineEventHandler(async (event): Promise<SeerrConfigView> => await saveSeerrConfig(await readBody(event)))
