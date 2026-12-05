import type { SeerrConfigInput, SeerrConfigView } from '#shared/types/seerr'

// The household's Seerr server, shared by every screen. Stored in the
// `config` mount with the API key sealed (secretBox.ts, NUXT_EMAIL_KEY), the
// same way as IMAP passwords. The key never goes back to the page.

export interface StoredSeerrConfig {
  url: string
  apiKey: SealedSecret
}

// Seerr's own URL plus its decrypted key, for server-side calls only
export interface SeerrConnection {
  url: string
  apiKey: string
}

const STORAGE_KEY = 'seerr'

export async function getSeerrConfig(): Promise<StoredSeerrConfig | null> {
  return await useStorage('config').getItem<StoredSeerrConfig>(STORAGE_KEY)
}

// null when nothing is saved or the key can't be decrypted
export async function getSeerrConnection(): Promise<SeerrConnection | null> {
  const config = await getSeerrConfig()
  if (!config) return null
  try {
    return { url: config.url, apiKey: unseal(config.apiKey) }
  }
  catch {
    return null
  }
}

export async function viewSeerrConfig(): Promise<SeerrConfigView> {
  const config = await getSeerrConfig()
  return {
    keyConfigured: canSeal(),
    url: config?.url ?? null,
    keyUnreadable: config !== null && (await getSeerrConnection()) === null,
  }
}

function badRequest(message: string): never {
  throw createError({ statusCode: 400, message })
}

// Seerr usually lives on the home network, so LAN hosts are allowed (like
// IMAP servers, unlike news feeds). Kept to the base URL, no trailing slash.
function parseSeerrUrl(raw: unknown): string {
  let url: URL
  try {
    url = new URL(String(raw ?? '').trim())
  }
  catch {
    badRequest('Enter Seerr\'s address, e.g. http://192.168.1.20:5055.')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') badRequest('The address must start with http:// or https://.')
  if (url.username || url.password) badRequest('Leave the user name and password out of the address.')
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '')
}

// Checks the address and key against Seerr before anything is saved, so a
// typo shows up in Settings rather than as an empty page
export async function saveSeerrConfig(body: unknown): Promise<SeerrConfigView> {
  if (!canSeal()) throw createError({ statusCode: 409, message: 'Set NUXT_EMAIL_KEY on the server before adding Seerr.' })
  const input = (body ?? {}) as Partial<Record<keyof SeerrConfigInput, unknown>>
  const url = parseSeerrUrl(input.url)
  let apiKey = typeof input.apiKey === 'string' ? input.apiKey.trim() : ''
  if (!apiKey) {
    const saved = await getSeerrConnection()
    if (!saved) badRequest((await getSeerrConfig()) ? 'The saved API key can\'t be read (NUXT_EMAIL_KEY changed?). Enter it again.' : 'Enter the API key.')
    apiKey = saved.apiKey
  }

  await verifySeerrConnection({ url, apiKey })
  await useStorage('config').setItem<StoredSeerrConfig>(STORAGE_KEY, { url, apiKey: seal(apiKey) })
  await Promise.all([restartSeerrSync(), publishSidePages()])
  return await viewSeerrConfig()
}

export async function removeSeerrConfig(): Promise<void> {
  await useStorage('config').removeItem(STORAGE_KEY)
  await Promise.all([restartSeerrSync(), publishSidePages()])
}
