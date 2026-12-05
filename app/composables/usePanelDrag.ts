// Drag (or tap) a panel's handle to open and close it. The panel follows the
// finger with an inline transform, then settles open or closed from the
// release speed, or from how far it got. Bind the returned handlers to every
// handle with v-on="…"; a tap (or keyboard click) toggles.
//
// Two layouts, picked per press by `axis()`:
//   x: the side panel, closed by shifting it right until only the handle
//      strip shows
//   y: the phone shade, closed by shifting it up out of view; dragging down
//      opens it
// Either way the panel's CSS owns the open (no transform) and closed
// positions and the transition; while dragging, `dragging` is true so the
// caller can switch that transition off.

export type PanelAxis = 'x' | 'y'

// Movement under this is a tap, not a drag
const DRAG_THRESHOLD_PX = 6
// A flick faster than this (px/ms) settles in its direction regardless of distance
const FLICK_VELOCITY = 0.3

export function usePanelDrag(panel: Ref<HTMLElement | null>, open: Ref<boolean>, axis: () => PanelAxis = () => 'x') {
  const dragging = ref(false)

  let pointerId: number | null = null
  let currentAxis: PanelAxis = 'x'
  let start = 0
  let startOffset = 0
  let closedOffset = 0
  // How far towards closed the panel is, 0 (open) to closedOffset
  let offset = 0
  let moved = false
  // Recent samples for the release velocity, positive = towards closed
  let last = { position: 0, time: 0 }
  let velocity = 0
  // A drag ends in a click on the handle; that click mustn't toggle again
  let suppressClick = false

  // How far the closed panel sits from open. offsetLeft/offsetTop ignore
  // transforms, so this is the same whether it's open or closed.
  //   x: its width plus the gap to the screen edge, minus the handle strip
  //      left showing
  //   y: its height plus any gap above it, so it's fully out of view
  function measureClosedOffset(el: HTMLElement, handle: HTMLElement) {
    if (currentAxis === 'y') return el.offsetHeight + el.offsetTop
    const container = el.offsetParent as HTMLElement | null
    const edgeGap = (container?.clientWidth ?? window.innerWidth) - el.offsetLeft - el.offsetWidth
    return el.offsetWidth + edgeGap - handle.offsetWidth
  }

  // Pointer position along the axis, signed so that larger = towards closed
  // (right for the side panel, up for the shade)
  function position(event: PointerEvent) {
    return currentAxis === 'x' ? event.clientX : -event.clientY
  }

  function setOffset(value: number) {
    offset = Math.min(Math.max(value, 0), closedOffset)
    if (!panel.value) return
    panel.value.style.transform = currentAxis === 'x' ? `translateX(${offset}px)` : `translateY(${-offset}px)`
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
        currentAxis = axis()
        moved = false
        velocity = 0
        start = position(event)
        last = { position: start, time: event.timeStamp }
        closedOffset = measureClosedOffset(el, event.currentTarget as HTMLElement)
        startOffset = open.value ? 0 : closedOffset
        ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
      },
      pointermove(event: PointerEvent) {
        if (event.pointerId !== pointerId) return
        const delta = position(event) - start
        if (!moved) {
          if (Math.abs(delta) < DRAG_THRESHOLD_PX) return
          moved = true
          dragging.value = true
        }
        const elapsed = event.timeStamp - last.time
        if (elapsed > 0) velocity = (position(event) - last.position) / elapsed
        last = { position: position(event), time: event.timeStamp }
        setOffset(startOffset + delta)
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
