import type { HomeUpdate } from '#shared/types/home'
import type { ScreenCommand } from '#shared/types/kiosk'
import { FRAME_SETTING_KEYS } from '#shared/utils/deviceSettings'

const STALE_MS = 60_000
const WATCHDOG_MS = 15_000

// Keeps stores in sync with the server's SSE feed (server/api/ha/stream.get.ts).
// Starts after mount so the stores already hold their SSR data; the stream's
// first messages are a full snapshot, so reopening always resyncs.
//
// EventSource only retries a dropped connection by itself. It gives up for
// good on a non-200 reply (e.g. a 502 while the server redeploys), and a
// half-open connection never errors at all. The server pings every 25s, so
// a stream that has been silent for STALE_MS is reopened. It is also
// reopened when the screen wakes from off (the page is frozen while off)
// and when the page becomes visible again.
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.hook('app:mounted', () => {
    const lights = useLightsStore()
    const devices = useDevicesStore()
    const homePanel = useHomePanelStore()
    const mediaPlayer = useMediaPlayerStore()
    const todos = useTodosStore()
    const updates = useUpdatesStore()
    const email = useEmailStore()
    const seerr = useSeerrStore()
    const arr = useArrStore()
    const presence = usePresenceStore()
    const theme = useThemeStore()
    const backdrop = useBackdropStore()
    const calendar = useCalendarStore()
    const sidePages = useSidePagesStore()
    const layout = useLayoutStore()
    const settingsButton = useSettingsButtonStore()
    const kiosk = useKiosk()
    const settings = useSettingsStore()

    function apply(update: HomeUpdate) {
      if (update.kind === 'light') lights.applyLight(update.light)
      else if (update.kind === 'device') devices.applyDevice(update.device)
      else if (update.kind === 'panel') homePanel.applyPanel(update.entities)
      else if (update.kind === 'media') mediaPlayer.applyPlayer(update.player)
      else if (update.kind === 'todo') todos.applyList(update.list)
      else if (update.kind === 'summary') updates.applySummary(update.summary)
      else if (update.kind === 'emails') email.applyEmails(update.feed)
      else if (update.kind === 'seerr') seerr.applyFeed(update.feed)
      else if (update.kind === 'arr') arr.applyFeed(update.feed)
      else if (update.kind === 'presence') presence.applyPresence(update.presence)
      else if (update.kind === 'news') refreshNuxtData('news')
      else if (update.kind === 'calendar') { calendar.refresh(); layout.refresh() }
      else if (update.kind === 'layouts') layout.applyConfig(update.config)
      else if (update.kind === 'pages') sidePages.applyPages({ order: update.order, unavailable: update.unavailable })
      else if (update.kind === 'settingsButton') settingsButton.applyVisible(update.visible)
      else if (update.kind === 'theme') theme.applyTheme(update.theme)
      else if (update.kind === 'themeColours') theme.applyColours(update.colours)
      else if (update.kind === 'backdrop') backdrop.applyPhoto(update.photo)
      else if (update.kind === 'screen') applyScreen(update.command)
      else if (update.kind === 'frameSettings' && kiosk.available) settings.apply(update.settings, FRAME_SETTING_KEYS)
    }

    // Brightness goes through the frame's setting so it survives a kiosk
    // restart and is reported back (plugins/kiosk.client.ts applies it)
    function applyScreen(command: ScreenCommand) {
      if (!kiosk.available) return
      if (command.action === 'brightness') settings.brightness = command.level < 0 ? null : command.level
      else kiosk.run(command)
    }

    let source: EventSource | null = null
    let lastMessageAt = 0
    const touch = () => { lastMessageAt = Date.now() }
    function open() {
      source?.close()
      touch()
      source = new EventSource('/api/ha/stream')
      source.addEventListener('ping', touch)
      source.addEventListener('update', (message) => {
        touch()
        apply(JSON.parse((message as MessageEvent<string>).data) as HomeUpdate)
      })
    }

    function reopenIfStale() {
      if (Date.now() - lastMessageAt > STALE_MS) open()
    }

    open()
    setInterval(reopenIfStale, WATCHDOG_MS)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reopenIfStale()
    })
    watch(kiosk.screen, (screen, previous) => {
      if (screen === 'awake' && previous === 'off') open()
    })
  })
})
