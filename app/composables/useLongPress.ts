// Tap vs long press on one element, via pointer events (touch and mouse).
// Bind the returned handlers with v-on="…" (keys are plain event names). A press that moves more than
// MOVE_TOLERANCE_PX is treated as a scroll and fires neither.

const MOVE_TOLERANCE_PX = 10

export function useLongPress(handlers: { onTap: () => void, onLongPress: () => void }, delayMs = 450) {
  let timer: ReturnType<typeof setTimeout> | null = null
  let start: { x: number, y: number } | null = null
  let longPressed = false

  function reset() {
    if (timer) clearTimeout(timer)
    timer = null
    start = null
  }

  return {
    pointerdown(event: PointerEvent) {
      longPressed = false
      start = { x: event.clientX, y: event.clientY }
      timer = setTimeout(() => {
        longPressed = true
        navigator.vibrate?.(10)
        handlers.onLongPress()
      }, delayMs)
    },
    pointermove(event: PointerEvent) {
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > MOVE_TOLERANCE_PX) reset()
    },
    pointerup() {
      if (start && !longPressed) handlers.onTap()
      reset()
    },
    pointercancel: reset,
    pointerleave: reset,
    // Stop the browser's own long-press menu
    contextmenu: (event: Event) => event.preventDefault(),
  }
}
