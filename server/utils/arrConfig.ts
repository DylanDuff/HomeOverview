import { ARR_DETAILS, type ArrConfigInput, type ArrConfigView, type ArrService } from '#shared/types/arr'

// The household's Sonarr and Radarr servers, each optional and shared by
// every screen. Stored in the `config` mount (`arr:sonarr`, `arr:radarr`)
// with the API key sealed (secretBox.ts, NUXT_EMAIL_KEY), like the Seerr
// key. The key never goes back to the page. Docs: docs/arr.md.

export interface StoredArrConfig {
  url: string
  apiKey: SealedSecret
}

// A server's own URL plus its decrypted key, for server-side calls only
export interface ArrConnection {
  service: ArrService
  url: string
  apiKey: string
}

function storageKey(service: ArrService): string {
  return `arr:${service}`
}

export async function getArrConfig(service: ArrService): Promise<StoredArrConfig | null> {
  return await useStorage('config').getItem<StoredArrConfig>(storageKey(service))
}

// null when nothing is saved or the key can't be decrypted
export async function getArrConnection(service: ArrService): Promise<ArrConnection | null> {
  const config = await getArrConfig(service)
  if (!config) return null
  try {
    return { service, url: config.url, apiKey: unseal(config.apiKey) }
  }
  catch {
    return null
  }
}

export async function viewArrConfig(service: ArrService): Promise<ArrConfigView> {
  const config = await getArrConfig(service)
  return {
    keyConfigured: canSeal(),
    url: config?.url ?? null,
    keyUnreadable: config !== null && (await getArrConnection(service)) === null,
  }
}

function badRequest(message: string): never {
  throw createError({ statusCode: 400, message })
}

// These live on the home network, so LAN hosts are allowed (like IMAP and
// Seerr, unlike news feeds). Kept to the base URL, no trailing slash, so a
// URL base (reverse proxy path) still works.
function parseArrUrl(service: ArrService, raw: unknown): string {
  const { label, port } = ARR_DETAILS[service]
  let url: URL
  try {
    url = new URL(String(raw ?? '').trim())
  }
  catch {
    badRequest(`Enter ${label}'s address, e.g. http://192.168.1.20:${port}.`)
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') badRequest('The address must start with http:// or https://.')
  if (url.username || url.password) badRequest('Leave the user name and password out of the address.')
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '')
}

// Checks the address and key before anything is saved, so a typo shows up
// in Settings rather than as an empty page
export async function saveArrConfig(service: ArrService, body: unknown): Promise<ArrConfigView> {
  const { label } = ARR_DETAILS[service]
  if (!canSeal()) throw createError({ statusCode: 409, message: `Set NUXT_EMAIL_KEY on the server before adding ${label}.` })
  const input = (body ?? {}) as Partial<Record<keyof ArrConfigInput, unknown>>
  const url = parseArrUrl(service, input.url)
  let apiKey = typeof input.apiKey === 'string' ? input.apiKey.trim() : ''
  if (!apiKey) {
    const saved = await getArrConnection(service)
    if (!saved) badRequest((await getArrConfig(service)) ? 'The saved API key can\'t be read (NUXT_EMAIL_KEY changed?). Enter it again.' : 'Enter the API key.')
    apiKey = saved.apiKey
  }

  await verifyArrConnection({ service, url, apiKey })
  await useStorage('config').setItem<StoredArrConfig>(storageKey(service), { url, apiKey: seal(apiKey) })
  await Promise.all([restartArrSync(), publishSidePages()])
  return await viewArrConfig(service)
}

export async function removeArrConfig(service: ArrService): Promise<void> {
  await useStorage('config').removeItem(storageKey(service))
  await Promise.all([restartArrSync(), publishSidePages()])
}
