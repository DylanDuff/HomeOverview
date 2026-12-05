import { ARR_SERVICES } from '#shared/types/arr'
import { completePageOrder, type SidePageKey, type SidePages } from '#shared/utils/sidePages'

// The order of the side panel's pages, shared by every device (like the
// theme). Stored in the `config` mount; a save reaches every open dashboard
// as a `pages` update over the live stream.

const STORAGE_KEY = 'side-pages'

// Pages that need an integration set up first. Until their check passes
// they're left off the panel and its dots (Settings > Panel pages still
// lists them, marked). To gate a new page: add its check here and call
// publishSidePages() whenever that integration is added or removed.
const PAGE_REQUIREMENTS: Partial<Record<SidePageKey, () => Promise<boolean>>> = {
  // Any of Seerr, Sonarr or Radarr
  media: async () => (await Promise.all([getSeerrConfig(), ...ARR_SERVICES.map(getArrConfig)])).some(config => config !== null),
}

async function unavailablePages(): Promise<SidePageKey[]> {
  const checks = await Promise.all(Object.entries(PAGE_REQUIREMENTS).map(async ([key, ready]) => (await ready().catch(() => false)) ? null : key as SidePageKey))
  return checks.filter(key => key !== null)
}

async function getPageOrder(): Promise<SidePageKey[]> {
  return completePageOrder(await useStorage('config').getItem<string[]>(STORAGE_KEY))
}

export async function getSidePages(): Promise<SidePages> {
  const [order, unavailable] = await Promise.all([getPageOrder(), unavailablePages()])
  return { order, unavailable }
}

// Tells every dashboard the current pages: after a reorder, or when an
// integration behind a page is added or removed
export async function publishSidePages(): Promise<SidePages> {
  const pages = await getSidePages()
  publishHomeUpdate({ kind: 'pages', ...pages })
  return pages
}

export async function savePageOrder(order: SidePageKey[]): Promise<SidePages> {
  await useStorage('config').setItem(STORAGE_KEY, completePageOrder(order))
  return await publishSidePages()
}
