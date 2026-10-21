// Returns a new array with `item` replacing the element that has the same
// `key` value, or appended if there isn't one. Order is preserved.
export function upsertBy<T, K extends keyof T>(list: T[] | null | undefined, item: T, key: K): T[] {
  const items = list ?? []
  const index = items.findIndex(existing => existing[key] === item[key])
  return index === -1 ? [...items, item] : items.map((existing, i) => (i === index ? item : existing))
}
