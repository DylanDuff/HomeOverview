import type { BackdropConfigView } from '#shared/types/backdrop'

// Saves any of { source, photoId, topic, intervalMinutes, unsplashKey }.
// A new key is checked with Unsplash first; a photo id is looked up there.
export default defineEventHandler(async (event): Promise<BackdropConfigView> => await saveBackdropConfig(await readBody(event)))
