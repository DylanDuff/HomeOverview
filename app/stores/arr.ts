import { ARR_SERVICES, type ArrFeed } from '#shared/types/arr'

// Sonarr / Radarr downloads, upcoming releases and recent imports
// (server/utils/arr.ts), for the side panel's Media page. Read-only; live
// changes arrive via applyFeed().
export const useArrStore = defineStore('arr', () => {
  const app = useAppStore()
  const request = useFetch<ArrFeed>(() => `/api/arr?_v=${app.bust}`, { key: 'arr' })
  const { data, status, error } = request

  function applyFeed(feed: ArrFeed) {
    data.value = feed
  }

  return {
    // Awaited once in app.vue so SSR renders with data
    ready: () => request,
    applyFeed,
    // Pull to refresh: re-read both servers now
    refresh: () => fetchFresh(data, '/api/arr'),
    data,
    // Either server is saved
    configured: computed(() => ARR_SERVICES.some(service => data.value?.services[service].configured)),
    // Errors from each saved server, for the top of the page
    errors: computed(() => ARR_SERVICES.flatMap(service => data.value?.services[service].error ?? [])),
    pending: computed(() => status.value === 'pending'),
    error,
  }
})
