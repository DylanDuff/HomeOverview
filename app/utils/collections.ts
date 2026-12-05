// Returns a new array with `item` replacing the element that has the same
// `key` value, or appended if there isn't one. Order is preserved.
export function upsertBy<T, K extends keyof T>(list: T[] | null | undefined, item: T, key: K): T[] {
  const items = list ?? []
  const index = items.findIndex(existing => existing[key] === item[key])
  return index === -1 ? [...items, item] : items.map((existing, i) => (i === index ? item : existing))
}

// Returns a new array with the element at `index` moved `offset` places
// (clamped to the ends). Used by Settings' up/down reorder buttons.
export function moveItem<T>(list: readonly T[], index: number, offset: number): T[] {
  const items = [...list]
  const [item] = items.splice(index, 1)
  const target = Math.min(Math.max(index + offset, 0), items.length)
  items.splice(target, 0, item as T)
  return items
}
