// Dim the screen by hand (long-press the header's time). On the wall frame
// the kiosk dims natively: black at minimum brightness, and a tap wakes it.
// Anywhere else there's no backlight to control, so ScreenDimmer covers
// the page with a dark overlay that a tap clears. Reference: docs/kiosk.md.

// A tap landing within this long after dimming is the end of the press
// that dimmed, not a request to wake
const SETTLE_MS = 500

let dimmedAt = 0

export function useScreenDim() {
  const dimmed = useState('screen-dimmed', () => false)
  const kiosk = useKiosk()

  function dim() {
    if (kiosk.bridge) {
      kiosk.bridge.dim()
      return
    }
    dimmedAt = Date.now()
    dimmed.value = true
  }

  function wake() {
    if (Date.now() - dimmedAt < SETTLE_MS) return
    dimmed.value = false
  }

  return { dimmed: readonly(dimmed), dim, wake }
}
