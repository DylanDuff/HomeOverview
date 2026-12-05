import type { BackdropConfigView } from '#shared/types/backdrop'

// Background photo settings for Settings > Appearance (never the key)
export default defineEventHandler(async (): Promise<BackdropConfigView> => await viewBackdropConfig())
