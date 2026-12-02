import type { HomeUpdate } from '#shared/types/home'

// Keeps stores in sync with the server's SSE feed (server/api/ha/stream.get.ts).
// Starts after mount so the stores already hold their SSR data; the stream's
// first messages are a full snapshot. EventSource reconnects by itself on a
// dropped connection, but the kiosk freezes the page while its screen is
// off, so the stream is also reopened whenever the screen wakes.
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.hook('app:mounted', () => {
    const lights = useLightsStore()
    const devices = useDevicesStore()
    const homePanel = useHomePanelStore()
    const mediaPlayer = useMediaPlayerStore()
    const todos = useTodosStore()
    const updates = useUpdatesStore()
    const email = useEmailStore()
    const presence = usePresenceStore()
    const theme = useThemeStore()
    const kiosk = useKiosk()

    function apply(update: HomeUpdate) {
      if (update.kind === 'light') lights.applyLight(update.light)
      else if (update.kind === 'device') devices.applyDevice(update.device)
      else if (update.kind === 'panel') homePanel.applyPanel(update.entities)
      else if (update.kind === 'media') mediaPlayer.applyPlayer(update.player)
      else if (update.kind === 'todo') todos.applyList(update.list)
      else if (update.kind === 'summary') updates.applySummary(update.summary)
      else if (update.kind === 'emails') email.applyEmails(update.feed)
      else if (update.kind === 'presence') presence.applyPresence(update.presence)
      else if (update.kind === 'news') refreshNuxtData('news')
      else if (update.kind === 'theme') theme.applyTheme(update.theme)
      else kiosk.run(update.command)
    }

    let source: EventSource | null = null
    function open() {
      source?.close()
      source = new EventSource('/api/ha/stream')
      source.addEventListener('update', (message) => {
        apply(JSON.parse((message as MessageEvent<string>).data) as HomeUpdate)
      })
    }

    open()
    watch(kiosk.screen, (screen, previous) => {
      if (screen === 'awake' && previous === 'off') open()
    })
  })
})
