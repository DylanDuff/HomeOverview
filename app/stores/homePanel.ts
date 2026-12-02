// Which HA entities the side panel's Home page shows, in order. One layout
// for the whole household (server/utils/panelConfig.ts); edited in Settings
// and pushed live to every open dashboard.
export const useHomePanelStore = defineStore('homePanel', () => {
  const app = useAppStore()
  const request = useFetch<string[]>(() => `/api/ha/panel?_v=${app.bust}`)
  const { data: entities } = request

  async function save(next: string[]) {
    entities.value = await $fetch<string[]>('/api/ha/panel', { method: 'PUT', body: next })
  }

  async function reset() {
    entities.value = await $fetch<string[]>('/api/ha/panel', { method: 'DELETE' })
  }

  function applyPanel(next: string[]) {
    entities.value = next
  }

  return {
    // Awaited once in app.vue so SSR renders with data (see there)
    ready: () => request,
    // Live updates from /api/ha/stream (plugins/haLive.client.ts)
    applyPanel,
    entities,
    save,
    reset,
  }
})
