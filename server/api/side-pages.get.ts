import type { SidePages } from '#shared/utils/sidePages'

// The side panel's pages in display order, and which are hidden for now
export default defineEventHandler(async (): Promise<SidePages> => await getSidePages())
