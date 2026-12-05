// Drag (or tap) a side panel's handle to open and close it. The panel follows
// the finger with an inline transform, then settles open or closed from the
// release speed, or from how far it got. Bind the returned handlers to the
// handle with v-on="…"; a tap (or keyboard click) toggles as before.
//
// Expects the panel's CSS to own the open (no transform) and closed (shifted
// right) positions and the transition; while dragging, `dragging` is true so
// the caller can switch that transition off.

// Movement under this is a tap, not a drag
const DRAG_THRESHOLD_PX = 6
// A flick faster than this (px/ms) settles in its direction regardless of distance
const FLICK_VELOCITY = 0.3

export function usePanelDrag(panel: Ref<HTMLElement | null>, open: Ref<boolean>) {
  const dragging = ref(false)

  let pointerId: number | null = null
  let startX = 0
  let startOffset = 0
  let closedOffset = 0
  let offset = 0
  let moved = false
  // Recent samples for the release velocity
  let last = { x: 0, time: 0 }
  let velocity = 0
  // A drag ends in a click on the handle; that click mustn't toggle again
  let suppressClick = false

  // How far right the closed panel sits: its width plus the gap to the
  // screen edge, minus the handle strip left showing. offsetLeft ignores
  // transforms, so this is the same whether it's open or closed.
  function measureClosedOffset(el: HTMLElement, handle: HTMLElement) {
    const container = el.offsetParent as HTMLElement | null
    const edgeGap = (container?.clientWidth ?? window.innerWidth) - el.offsetLeft - el.offsetWidth
    return el.offsetWidth + edgeGap - handle.offsetWidth
  }

  function setOffset(value: number) {
    offset = Math.min(Math.max(value, 0), closedOffset)
    if (panel.value) panel.value.style.transform = `translateX(${offset}px)`
  }

  function finish() {
    pointerId = null
    if (!moved) return
    suppressClick = true
    // Clearing the inline transform with the transition back on animates
    // from where the finger left it to the class's position
    const settleOpen = Math.abs(velocity) > FLICK_VELOCITY ? velocity < 0 : offset < closedOffset / 2
    dragging.value = false
    if (panel.value) panel.value.style.transform = ''
    open.value = settleOpen
  }

  return {
    dragging,
    handlers: {
      pointerdown(event: PointerEvent) {
        const el = panel.value
        if (!el || pointerId !== null || event.button !== 0) return
        pointerId = event.pointerId
        moved = false
        velocity = 0
        startX = event.clientX
        last = { x: event.clientX, time: event.timeStamp }
        closedOffset = measureClosedOffset(el, event.currentTarget as HTMLElement)
        startOffset = open.value ? 0 : closedOffset
        ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
      },
      pointermove(event: PointerEvent) {
        if (event.pointerId !== pointerId) return
        const dx = event.clientX - startX
        if (!moved) {
          if (Math.abs(dx) < DRAG_THRESHOLD_PX) return
          moved = true
          dragging.value = true
        }
        const elapsed = event.timeStamp - last.time
        if (elapsed > 0) velocity = (event.clientX - last.x) / elapsed
        last = { x: event.clientX, time: event.timeStamp }
        setOffset(startOffset + dx)
      },
      pointerup(event: PointerEvent) {
        if (event.pointerId !== pointerId) return
        // A pause before letting go isn't a flick
        if (event.timeStamp - last.time > 100) velocity = 0
        finish()
      },
      pointercancel(event: PointerEvent) {
        if (event.pointerId === pointerId) finish()
      },
      click() {
        if (suppressClick) {
          suppressClick = false
          return
        }
        open.value = !open.value
      },
    },
  }
}
