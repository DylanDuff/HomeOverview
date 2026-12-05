import {
  BACKDROP_INTERVALS, BACKDROP_SOURCES,
  type BackdropConfigInput, type BackdropConfigView, type BackdropInterval, type BackdropSource, type UnsplashPhoto,
} from '#shared/types/backdrop'

// The household's background photo settings, shared by every screen and
// every theme that shows a photo. Stored in the `config` mount; the Unsplash
// key is sealed (secretBox.ts, NUXT_EMAIL_KEY) and never sent back. An
// uploaded image lives in the `backdrop` mount (bytes) with its type here.

export interface StoredBackdropConfig {
  source: BackdropSource | null
  photo: UnsplashPhoto | null
  topic: string | null
  intervalMinutes: BackdropInterval
  unsplashKey: SealedSecret | null
  upload: { type: string, version: number } | null
}

const STORAGE_KEY = 'backdrop'
const UPLOAD_KEY = 'upload'
const MAX_TOPIC_LENGTH = 60
// Settings shrinks photos to 2560px before upload; this only stops abuse
export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024
export const UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

const EMPTY: StoredBackdropConfig = { source: null, photo: null, topic: null, intervalMinutes: 60, unsplashKey: null, upload: null }

export async function getBackdropConfig(): Promise<StoredBackdropConfig> {
  const saved = await useStorage('config').getItem<StoredBackdropConfig>(STORAGE_KEY)
  return { ...EMPTY, ...saved }
}

async function writeConfig(config: StoredBackdropConfig): Promise<void> {
  await useStorage('config').setItem<StoredBackdropConfig>(STORAGE_KEY, config)
  await restartBackdrop()
}

// null when none is saved or it can't be decrypted
export function readUnsplashKey(config: StoredBackdropConfig): string | null {
  if (!config.unsplashKey) return null
  try {
    return unseal(config.unsplashKey)
  }
  catch {
    return null
  }
}

export async function viewBackdropConfig(): Promise<BackdropConfigView> {
  const config = await getBackdropConfig()
  return {
    source: config.source,
    hasUpload: config.upload !== null,
    photo: config.photo,
    topic: config.topic,
    intervalMinutes: config.intervalMinutes,
    canSaveKey: canSeal(),
    hasUnsplashKey: config.unsplashKey !== null,
    keyUnreadable: config.unsplashKey !== null && readUnsplashKey(config) === null,
    error: backdropError(),
  }
}

function badRequest(message: string): never {
  throw createError({ statusCode: 400, message })
}

// The saved key, or a 400 that says what to do
export async function requireUnsplashKey(): Promise<string> {
  const config = await getBackdropConfig()
  const key = readUnsplashKey(config)
  if (key) return key
  badRequest(config.unsplashKey ? 'The saved Unsplash key can\'t be read (NUXT_EMAIL_KEY changed?). Enter it again.' : 'Add an Unsplash access key first.')
}

async function asUnsplash<T>(work: Promise<T>): Promise<T> {
  try {
    return await work
  }
  catch (failure) {
    badRequest((failure as Error).message)
  }
}

export async function saveBackdropConfig(body: unknown): Promise<BackdropConfigView> {
  const input = (body ?? {}) as Partial<Record<keyof BackdropConfigInput, unknown>>
  const config = await getBackdropConfig()

  if (typeof input.unsplashKey === 'string' && input.unsplashKey.trim()) {
    if (!canSeal()) throw createError({ statusCode: 409, message: 'Set NUXT_EMAIL_KEY on the server before adding an Unsplash key.' })
    const key = input.unsplashKey.trim()
    await asUnsplash(verifyUnsplashKey(key))
    config.unsplashKey = seal(key)
  }
  if (input.intervalMinutes !== undefined) {
    if (!(BACKDROP_INTERVALS as readonly unknown[]).includes(input.intervalMinutes)) badRequest('Pick one of the listed intervals.')
    config.intervalMinutes = input.intervalMinutes as BackdropInterval
  }
  if (input.topic !== undefined) {
    const topic = String(input.topic).trim().slice(0, MAX_TOPIC_LENGTH)
    if (!topic) badRequest('Enter what the photos should show, e.g. mountains.')
    config.topic = topic
  }
  if (typeof input.photoId === 'string') {
    const key = await requireUnsplashKey()
    config.photo = await asUnsplash(getUnsplashPhoto(key, input.photoId))
  }
  if (input.source !== undefined) {
    if (!(BACKDROP_SOURCES as readonly unknown[]).includes(input.source)) badRequest('Unknown photo source.')
    config.source = input.source as BackdropSource
  }

  // A source is only usable with what it needs
  if (config.source === 'upload' && !config.upload) badRequest('Upload an image first.')
  if (config.source === 'unsplash' && !config.photo) badRequest('Pick a photo first.')
  if (config.source === 'topic' && !config.topic) badRequest('Enter what the photos should show.')
  if ((config.source === 'unsplash' || config.source === 'topic') && !readUnsplashKey(config)) badRequest('Add an Unsplash access key first.')

  await writeConfig(config)
  return await viewBackdropConfig()
}

export async function removeUnsplashKey(): Promise<BackdropConfigView> {
  const config = await getBackdropConfig()
  config.unsplashKey = null
  if (config.source === 'unsplash' || config.source === 'topic') config.source = config.upload ? 'upload' : null
  await writeConfig(config)
  return await viewBackdropConfig()
}

// Replaces the uploaded image and makes it the source
export async function saveBackdropUpload(bytes: Buffer, type: string): Promise<BackdropConfigView> {
  if (!(UPLOAD_TYPES as readonly string[]).includes(type)) badRequest('Upload a JPEG, PNG or WebP image.')
  if (!bytes.length) badRequest('The image is empty.')
  if (bytes.length > MAX_UPLOAD_BYTES) throw createError({ statusCode: 413, message: 'That image is too large (12 MB at most).' })
  await useStorage('backdrop').setItemRaw(UPLOAD_KEY, bytes)
  const config = await getBackdropConfig()
  config.upload = { type, version: Date.now() }
  config.source = 'upload'
  await writeConfig(config)
  return await viewBackdropConfig()
}

export async function readBackdropUpload(): Promise<{ bytes: Buffer, type: string, version: number } | null> {
  const { upload } = await getBackdropConfig()
  if (!upload) return null
  const bytes = await useStorage('backdrop').getItemRaw<Buffer>(UPLOAD_KEY)
  return bytes ? { bytes: Buffer.from(bytes), ...upload } : null
}
