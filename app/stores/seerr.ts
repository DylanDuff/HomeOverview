import type { SeerrDecision, SeerrFeed, SeerrRequest } from '#shared/types/seerr'

// Pending Seerr requests (server/utils/seerr.ts), for the Media page's
// Requests section. Live changes arrive via applyFeed().
export const useSeerrStore = defineStore('seerr', () => {
  const app = useAppStore()
  const request = useFetch<SeerrFeed>(() => `/api/seerr?_v=${app.bust}`, { key: 'seerr' })
  const { data, status, error } = request

  // Polled on the server, or another screen approved or declined one
  function applyFeed(feed: SeerrFeed) {
    data.value = feed
  }

  // The request leaves the list at once; the server's reply (and the live
  // update every screen gets) settles it. A failure puts it back.
  async function decide(item: SeerrRequest, decision: SeerrDecision) {
    const previous = data.value
    if (previous) data.value = { ...previous, requests: previous.requests.filter(other => other.id !== item.id) }
    try {
      data.value = await $fetch<SeerrFeed>(`/api/seerr/requests/${item.id}`, { method: 'POST', body: { decision } })
    }
    catch (failure) {
      data.value = previous
      await request.refresh()
      throw failure
    }
  }

  return {
    // Awaited once in app.vue so SSR renders with data
    ready: () => request,
    applyFeed,
    // Pull to refresh: re-read Seerr now
    refresh: () => fetchFresh(data, '/api/seerr'),
    decide,
    data,
    requests: computed(() => data.value?.requests ?? []),
    pending: computed(() => status.value === 'pending'),
    error,
  }
})
