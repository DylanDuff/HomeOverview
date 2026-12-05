import type { SidePageKey } from '#shared/utils/sidePages'

// The side panel's pages, in display order
export default defineEventHandler(async (): Promise<SidePageKey[]> => await getPageOrder())
