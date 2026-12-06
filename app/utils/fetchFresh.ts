// Pull to refresh: a feed route read with `?fresh`, so the server asks its
// source (Sonarr, Seerr, the mail servers…) now rather than returning its
// last poll, written into the store's data. The live stream may well have
// delivered the same thing already; this is for when the user doubts it.
export async function fetchFresh<T>(data: Ref<T | undefined>, url: string): Promise<void> {
  data.value = await $fetch<T>(url, { query: { fresh: '' } }) as T
}
