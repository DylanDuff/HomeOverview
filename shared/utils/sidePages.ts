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
