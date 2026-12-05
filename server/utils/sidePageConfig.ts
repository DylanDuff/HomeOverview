import { completePageOrder, type SidePageKey } from '#shared/utils/sidePages'

// The order of the side panel's pages, shared by every device (like the
// theme). Stored in the `config` mount; a save reaches every open dashboard
// as a `pages` update over the live stream.

const STORAGE_KEY = 'side-pages'

export async function getPageOrder(): Promise<SidePageKey[]> {
  return completePageOrder(await useStorage('config').getItem<string[]>(STORAGE_KEY))
}

export async function savePageOrder(order: SidePageKey[]): Promise<SidePageKey[]> {
  const saved = completePageOrder(order)
  await useStorage('config').setItem(STORAGE_KEY, saved)
  publishHomeUpdate({ kind: 'pages', order: saved })
  return saved
}
