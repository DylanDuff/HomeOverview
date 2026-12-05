// The side panel's pages, in their default order. Which order the panel
// shows them in is household-wide (server/utils/sidePageConfig.ts).
export const SIDE_PAGE_KEYS = ['home', 'lists', 'email', 'calendar', 'requests'] as const

export type SidePageKey = typeof SIDE_PAGE_KEYS[number]

export function isSidePageKey(value: unknown): value is SidePageKey {
  return SIDE_PAGE_KEYS.includes(value as SidePageKey)
}

// Any saved or submitted order becomes a complete one: unknown and repeated
// keys are dropped, and pages it doesn't mention (one added in a later
// version) go on the end in default order. Every page always shows.
export function completePageOrder(order: unknown): SidePageKey[] {
  const known = Array.isArray(order) ? order.filter(isSidePageKey) : []
  return [...new Set([...known, ...SIDE_PAGE_KEYS])]
}

// The panel's pages as GET/PUT /api/side-pages and the live `pages` update
// send them: the household's order, plus the pages hidden for now because
// the integration behind them isn't set up (server/utils/sidePageConfig.ts).
// Hidden pages keep their place in the order and come back where they were.
export interface SidePages {
  order: SidePageKey[]
  unavailable: SidePageKey[]
}
