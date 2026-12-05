import type { ScreenCommand, ScreenState } from '#shared/types/kiosk'

// Typed access to the Home HQ kiosk bridge (window.HomeHQ), injected by the
// wall frame's Android WebView. Undefined in a normal browser, so everything
// here is a no-op there. Reference: docs/kiosk.md.

interface HomeHQBridge {
  sleep: (wakeAtMs?: number) => boolean
  dim: (wakeAtMs?: number) => boolean
  wake: () => boolean
  setBrightness: (level: number) => boolean
  reload: () => boolean
  state: () => ScreenState
  canTurnOff: () => boolean
}

declare global {
  interface Window {
    HomeHQ?: HomeHQBridge
  }
}

// Shared across callers. Only ever written on the client.
const screen = ref<ScreenState>('awake')
let listening = false

function bridge(): HomeHQBridge | undefined {
  return import.meta.client ? window.HomeHQ : undefined
}

export function useKiosk() {
  const kiosk = bridge()

  if (kiosk && !listening) {
    listening = true
    screen.value = kiosk.state()
    // Fires on every change, including a tap or the alarm waking the screen
    window.addEventListener('homehq:state', (event) => {
      screen.value = (event as CustomEvent<ScreenState>).detail
    })
  }

  // Apply a command from an agent (MCP control_screen)
  function run(command: ScreenCommand): boolean {
    if (!kiosk) return false
    if (command.action === 'wake') return kiosk.wake()
    if (command.action === 'brightness') return kiosk.setBrightness(command.level)
    return kiosk[command.action](command.wakeAt)
  }

  return {
    available: Boolean(kiosk),
    screen: readonly(screen),
    bridge: kiosk,
    run,
  }
}

// For templates that are server-rendered: false on the server and during
// hydration, then whether this is the frame. Branching a template on
// useKiosk().available directly renders different DOM on the server and
// the frame, which breaks hydration.
export function useOnFrame() {
  const onFrame = ref(false)
  onMounted(() => { onFrame.value = Boolean(bridge()) })
  return readonly(onFrame)
}
