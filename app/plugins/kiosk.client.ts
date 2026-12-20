// Screen automation for the wall frame (Home HQ kiosk). Does nothing in a
// normal browser. Settings come from stores/settings.ts; the bridge is
// wrapped by composables/useKiosk.ts. Reference: docs/kiosk.md.
//
// Remember: no JavaScript runs while the screen is off, so anything that
// must turn it back on uses a native wake alarm (sleep(wakeAtMs)).

import { FRAME_SETTING_KEYS } from '#shared/utils/deviceSettings'

const MINUTE_MS = 60_000

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.hook('app:mounted', () => {
    const kiosk = useKiosk()
    if (!kiosk.bridge) return
    const bridge = kiosk.bridge

    const settings = useSettingsStore()
    const { brightness, sleepAt, wakeAt, idleDimMinutes, presenceEntity } = storeToRefs(settings)
    const presence = usePresenceStore()
    const { refreshAll } = useAppStore()
    const { formattedTime, sync } = useDateTime()

    // Report screen state, brightness and this frame's settings so agents
    // (MCP home_context, settings_context) and Home Assistant (MQTT) can
    // see them, including after an agent changed them (update_settings)
    const frameSettings = () => Object.fromEntries(FRAME_SETTING_KEYS.map(key => [key, settings[key]]))
    const report = () => $fetch('/api/kiosk/state', {
      method: 'POST',
      body: { screen: kiosk.screen.value, brightness: brightness.value, settings: frameSettings() },
    }).catch(() => {})
    report()
    watch(brightness, report)
    watch(frameSettings, report)

    watch(kiosk.screen, (screen, previous) => {
      report()
      // Coming back from off: timers and the stream were frozen, so catch up
      if (screen === 'awake' && previous === 'off') {
        sync()
        refreshAll()
      }
    })

    // Brightness: the kiosk doesn't keep it across restarts, so reapply
    watch(brightness, level => bridge.setBrightness(level ?? -1), { immediate: true })

    // Nightly sleep: when the clock reaches sleepAt, turn off until wakeAt.
    // Edge-triggered on the minute, so waking it by hand mid-window sticks.
    watch(formattedTime, () => {
      if (sleepAt.value && currentTime() === sleepAt.value && kiosk.screen.value === 'awake') {
        bridge.sleep(nextOccurrence(wakeAt.value))
      }
    })

    // Idle dim: any touch restarts the countdown; a tap also wakes a dim screen
    let idleTimer: ReturnType<typeof setTimeout> | null = null
    function restartIdle() {
      if (idleTimer) clearTimeout(idleTimer)
      idleTimer = null
      if (idleDimMinutes.value > 0) {
        idleTimer = setTimeout(() => {
          if (kiosk.screen.value === 'awake') bridge.dim()
        }, idleDimMinutes.value * MINUTE_MS)
      }
    }
    window.addEventListener('pointerdown', restartIdle, { passive: true })
    watch(idleDimMinutes, restartIdle, { immediate: true })

    // Presence: dim while the chosen person/sensor is away, wake on return.
    // dim() keeps the page live, so the stream can deliver the return.
    watch(
      () => (presenceEntity.value ? presence.isPresent(presenceEntity.value) : undefined),
      (present) => {
        if (present === false && kiosk.screen.value === 'awake') bridge.dim()
        else if (present === true && kiosk.screen.value === 'dim') bridge.wake()
      },
      { immediate: true },
    )
  })
})
