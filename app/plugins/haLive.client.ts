import type { HomeUpdate } from '#shared/types/home'

// Keeps device stores in sync with Home Assistant via the server's SSE feed
// (server/api/ha/stream.get.ts). Starts after mount so the stores already
// hold their SSR data; the stream's first messages are a full snapshot, and
// EventSource reconnects by itself if the connection drops.
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.hook('app:mounted', () => {
    const lights = useLightsStore()
    const mediaPlayer = useMediaPlayerStore()
    const todos = useTodosStore()
    const updates = useUpdatesStore()
    const email = useEmailStore()

    const source = new EventSource('/api/ha/stream')
    source.addEventListener('update', (message) => {
      const update = JSON.parse((message as MessageEvent<string>).data) as HomeUpdate
      if (update.kind === 'light') lights.applyLight(update.light)
      else if (update.kind === 'media') mediaPlayer.applyPlayer(update.player)
      else if (update.kind === 'todo') todos.applyList(update.list)
      else if (update.kind === 'summary') updates.applySummary(update.summary)
      else email.applyEmails(update.feed)
    })
  })
})
