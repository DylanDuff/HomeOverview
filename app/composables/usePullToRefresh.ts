// Pull to refresh for a scrolling side panel page (PullToRefresh.vue). Pull
// down while the page is at the top: the content follows the finger with
// rubber-band friction, revealing an indicator above it. Let go past the
// threshold and it holds open with the indicator spinning until `refresh`
// settles, then slides back. Docs: docs/side-panel.md#pull-to-refresh.
//
// Cheap on the frame by design:
// - Passive touch listeners only. Nothing is prevented: the page's
//   `overscroll-behavior-y: none` is what stops the browser's own bounce,
//   glow and pull to refresh, so scrolling never waits on this code.
// - A tap costs nothing: layout (scrollTop) is read once per gesture, after
//   the finger has moved, never on touchstart.
// - Each move writes two inline transforms (content and indicator), no Vue
//   state. The content gets its own layer (translate3d) only while it's
//   pulled or settling, and the inline styles are cleared at rest.
// - Touch only: the gesture is for the frame and phones. A horizontal swipe
//   is left to the page pager, and a pull only starts downwards at the top.

// Movement before the gesture picks a direction
const SLOP_PX = 8
// Rubber band: the content moves `limit × (1 − 1 / (pull × FRICTION / limit + 1))`,
// so it follows the finger at about half speed and stiffens towards the limit
const FRICTION = 0.55
const LIMIT_PX = 200
// Content offset (after friction) that refreshes on release: about 140px of finger travel
const THRESHOLD_PX = 56
// Where the content rests while refreshing, leaving the indicator in view
const HOLD_PX = 48
// Matches the settle transition in PullToRefresh.vue
const SETTLE_MS = 300
// The spinner shows at least this long, so a fast reply still reads as a refresh
const MIN_SPIN_MS = 500

export function rubberBand(pull: number): number {
  if (pull <= 0) return 0
  return LIMIT_PX * (1 - 1 / (pull * FRICTION / LIMIT_PX + 1))
}

export function usePullToRefresh(
  root: Ref<HTMLElement | null>,
  indicator: Ref<HTMLElement | null>,
  refresh: () => Promise<unknown>,
) {
  // Vue state changes once per gesture at most: the indicator's look
  const armed = ref(false)
  const refreshing = ref(false)

  let scroller: HTMLElement | null = null
  let touch: { id: number, x: number, y: number } | null = null
  let gesture: 'undecided' | 'pull' | 'ignore' = 'ignore'
  let origin = 0
  let offset = 0
  let settleTimer: ReturnType<typeof setTimeout> | undefined

  function place(value: number, settle = false) {
    offset = value
    const el = root.value
    if (!el) return
    el.classList.toggle('pull-refresh--settling', settle)
    el.classList.add('pull-refresh--moving')
    el.style.transform = `translate3d(0, ${value}px, 0)`
    if (indicator.value && !refreshing.value) {
      const progress = Math.min(value / THRESHOLD_PX, 1)
      indicator.value.style.opacity = String(progress)
      indicator.value.style.transform = `rotate(${progress * 270}deg)`
    }
  }

  // Slide back to rest, then drop the layer and the inline styles
  function release() {
    place(0, true)
    clearTimeout(settleTimer)
    settleTimer = setTimeout(() => {
      const el = root.value
      if (!el || offset !== 0) return
      el.classList.remove('pull-refresh--moving', 'pull-refresh--settling')
      el.style.transform = ''
      if (indicator.value) indicator.value.style.cssText = ''
    }, SETTLE_MS)
  }

  async function run() {
    refreshing.value = true
    if (indicator.value) indicator.value.style.cssText = ''
    place(HOLD_PX, true)
    const minimum = new Promise(resolve => setTimeout(resolve, MIN_SPIN_MS))
    try {
      await Promise.all([refresh(), minimum])
    }
    catch {
      // The page keeps what it had; the live stream carries on regardless
    }
    refreshing.value = false
    armed.value = false
    release()
  }

  function find(list: TouchList) {
    for (const item of list) if (item.identifier === touch?.id) return item
    return null
  }

  function onStart(event: TouchEvent) {
    if (touch || refreshing.value || event.touches.length > 1) {
      gesture = 'ignore'
      return
    }
    const first = event.changedTouches[0]!
    touch = { id: first.identifier, x: first.clientX, y: first.clientY }
    gesture = 'undecided'
  }

  function onMove(event: TouchEvent) {
    if (gesture === 'ignore') return
    const point = find(event.changedTouches)
    if (!point || !touch) return
    const dx = point.clientX - touch.x
    const dy = point.clientY - touch.y
    if (gesture === 'undecided') {
      if (Math.hypot(dx, dy) < SLOP_PX) return
      // Down, mostly vertical, and from the very top; anything else is a scroll or a page swipe
      gesture = dy > Math.abs(dx) && (scroller?.scrollTop ?? 1) <= 0 ? 'pull' : 'ignore'
      if (gesture === 'ignore') return
      clearTimeout(settleTimer)
      origin = dy
    }
    const next = rubberBand(dy - origin)
    place(next)
    const past = next >= THRESHOLD_PX
    if (past !== armed.value) {
      armed.value = past
      if (past) navigator.vibrate?.(10)
    }
  }

  function onEnd(event: TouchEvent) {
    if (!touch || !find(event.changedTouches)) return
    touch = null
    const pulled = gesture === 'pull'
    gesture = 'ignore'
    if (!pulled) return
    if (armed.value && event.type === 'touchend') void run()
    else {
      armed.value = false
      release()
    }
  }

  const listeners: [string, (event: TouchEvent) => void][] = [
    ['touchstart', onStart],
    ['touchmove', onMove],
    ['touchend', onEnd],
    ['touchcancel', onEnd],
  ]

  // Listens on the scrolling page around the content, so a pull can start
  // anywhere on it, below short content too
  onMounted(() => {
    scroller = root.value?.parentElement ?? null
    if (!scroller) return
    scroller.style.overscrollBehaviorY = 'none'
    for (const [type, handler] of listeners) scroller.addEventListener(type, handler as EventListener, { passive: true })
  })

  onBeforeUnmount(() => {
    clearTimeout(settleTimer)
    for (const [type, handler] of listeners) scroller?.removeEventListener(type, handler as EventListener)
  })

  return { armed, refreshing }
}
