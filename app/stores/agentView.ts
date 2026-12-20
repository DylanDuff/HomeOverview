import type { PublishedAgentView } from '#shared/types/agentView'

// The view an agent composed over MCP (set_view), if any. SSR'd from
// /api/agent/view, then replaced live by { kind: 'view' } updates
// (plugins/haLive.client.ts). Docs: docs/agent-ui.md.
export const useAgentViewStore = defineStore('agentView', () => {
  const app = useAppStore()
  const request = useFetch<PublishedAgentView | null>(() => `/api/agent/view?_v=${app.bust}`)
  const { data } = request
  const { now } = useDateTime()

  // Expired views drop off on the minute tick, without a server round trip
  const view = computed(() => {
    const published = data.value
    if (!published) return null
    return !published.expiresAt || Date.parse(published.expiresAt) > now.value ? published : null
  })

  return {
    ready: () => request,
    view,
    applyView: (published: PublishedAgentView | null) => { data.value = published },
  }
})
