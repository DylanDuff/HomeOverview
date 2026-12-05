import type { BackdropConfigView } from '#shared/types/backdrop'

// Forgets the Unsplash key; an Unsplash source falls back to the upload
export default defineEventHandler(async (): Promise<BackdropConfigView> => await removeUnsplashKey())
