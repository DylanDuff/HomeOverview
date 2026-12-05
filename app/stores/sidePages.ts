import { completePageOrder, type SidePageKey, type SidePages } from '#shared/utils/sidePages'

// The side panel's pages, shared by the household
// (server/utils/sidePageConfig.ts): their order, and which are hidden until
// the integration behind them is set up. Fetched during SSR so the panel
// renders in order; live changes arrive via applyPages().
export const useSidePagesStore = defineStore('sidePages', () => {
  const request = useFetch<SidePages>('/api/side-pages', { key: 'side-pages' })
  const { data } = request

  // Every page, hidden ones included (Settings > Panel pages)
  const order = computed(() => completePageOrder(data.value?.order))
  const unavailable = computed(() => data.value?.unavailable ?? [])
  // What the panel and its dots show
  const visibleOrder = computed(() => order.value.filter(key => !unavailable.value.includes(key)))

  // A change that already happened on the server (live stream)
  function applyPages(next: SidePages) {
    data.value = next
  }

  // Applies here at once; reverts and rethrows if the save fails
  async function save(next: SidePageKey[]) {
    const previous = data.value
    data.value = { order: next, unavailable: unavailable.value }
    try {
      data.value = await $fetch<SidePages>('/api/side-pages', { method: 'PUT', body: { order: next } })
    }
    catch (failure) {
      data.value = previous
      throw failure
    }
  }

  return { order, unavailable, visibleOrder, applyPages, save, ready: () => request }
})
