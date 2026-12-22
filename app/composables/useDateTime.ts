const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

interface DateTimeSnapshot {
  // Epoch ms of the snapshot; use for "x minutes ago" so SSR and hydration agree
  now: number
  hour: number
  weekday: string
  formattedTime: string
  formattedDate: string
}

function ordinalSuffix(day: number): string {
  const v = day % 100
  if (v >= 11 && v <= 13) return 'th'
  return ['th', 'st', 'nd', 'rd'][day % 10] ?? 'th'
}

function snapshot(now: Date): DateTimeSnapshot {
  const h = now.getHours()
  const m = now.getMinutes()
  const displayH = h % 12 || 12
  const ampm = h >= 12 ? 'pm' : 'am'
  const day = now.getDate()

  return {
    now: now.getTime(),
    hour: h + m / 60,
    weekday: WEEKDAYS[now.getDay()]!,
    formattedTime: `${displayH}:${m.toString().padStart(2, '0')}${ampm}`,
    formattedDate: `${MONTHS[now.getMonth()]} ${day}${ordinalSuffix(day)}, ${now.getFullYear()}`,
  }
}

let started = false
let sync: () => void = () => {}

// Server renders with its own clock; the value travels to the client via
// useState so hydration matches, then the client takes over once hydrated.
// Ticking before hydration would leave SSR'd styles (e.g. the sky gradient)
// stale, since Vue doesn't patch attribute mismatches during hydration.
export function useDateTime() {
  const state = useState('date-time', () => snapshot(new Date()))

  if (import.meta.client && !started) {
    started = true
    onNuxtReady(() => {
      const tick = () => { state.value = snapshot(new Date()) }
      sync = tick
      tick()
      setInterval(tick, 60_000)
    })
  }

  return {
    now: computed(() => state.value.now),
    hour: computed(() => state.value.hour),
    weekday: computed(() => state.value.weekday),
    formattedTime: computed(() => state.value.formattedTime),
    // "1:42pm" in its two parts, for headers that set them apart
    clock: computed(() => state.value.formattedTime.slice(0, -2)),
    meridiem: computed(() => state.value.formattedTime.slice(-2)),
    formattedDate: computed(() => state.value.formattedDate),
    // Re-read the clock now, e.g. after the kiosk screen wakes (timers don't
    // run while it's off, so the minute tick may be stale)
    sync: () => sync(),
  }
}
