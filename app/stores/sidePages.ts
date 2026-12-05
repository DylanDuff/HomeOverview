import { completePageOrder, type SidePageKey } from '#shared/utils/sidePages'

// The order of the side panel's pages, shared by the household
// (server/utils/sidePageConfig.ts). Fetched during SSR so the panel renders
// in order; live changes arrive via applyOrder().
export const useSidePagesStore = defineStore('sidePages', () => {
  const request = useFetch<SidePageKey[]>('/api/side-pages', { key: 'side-pages' })
  const { data } = request

  const order = computed(() => completePageOrder(data.value))

  // A change that already happened on the server (live stream)
  function applyOrder(next: SidePageKey[]) {
    data.value = next
  }

  // Applies here at once; reverts and rethrows if the save fails
  async function save(next: SidePageKey[]) {
    const previous = data.value
    data.value = next
    try {
      data.value = await $fetch<SidePageKey[]>('/api/side-pages', { method: 'PUT', body: { order: next } })
    }
    catch (failure) {
      data.value = previous
      throw failure
    }
  }

  return { order, applyOrder, save, ready: () => request }
})
