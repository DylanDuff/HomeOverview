import type { SeerrConfigView } from '#shared/types/seerr'

// The saved Seerr address for Settings. Never the API key.
export default defineEventHandler(async (): Promise<SeerrConfigView> => await viewSeerrConfig())
