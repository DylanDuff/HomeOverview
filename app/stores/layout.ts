import { DEFAULT_LAYOUT_SCHEDULE, isLayoutKey, layoutAt, type LayoutConfig, type LayoutKey } from '#shared/utils/layouts'

// Which dashboard layout shows (shared/utils/layouts.ts): worked out from
// the shared clock, so SSR and hydration agree, plus the household's
// schedule and days off (GET /api/layouts). Days off come from calendars,
// which aren't pushed, so the config is re-read every half hour.
//
// Someone at the screen can pick a layout by hand (long press the
// greeting). It holds until the schedule moves on to another layout, then
// the schedule takes over again. Docs: docs/layouts.md.
const POLL_MS = 30 * 60 * 1000

export const useLayoutStore = defineStore('layout', () => {
  const app = useAppStore()
  const request = useFetch<LayoutConfig>(() => `/api/layouts?_v=${app.bust}`, { key: 'layouts' })
  const { data: config, refresh } = request
  if (import.meta.client) setInterval(() => refresh(), POLL_MS)

  // What the server rendered, kept until the page has hydrated. A browser in
  // another time zone works out a different layout from the same moment, and
  // hydrating one layout over another's markup leaves both on the page.
  const rendered = useState<LayoutKey | null>('rendered-layout', () => null)
  if (import.meta.client) onNuxtReady(() => { rendered.value = null })

  const { now } = useDateTime()
  const scheduled = computed<LayoutKey>(() => rendered.value ?? layoutAt(new Date(now.value), config.value ?? { schedule: DEFAULT_LAYOUT_SCHEDULE, daysOff: [] }))

  // `from` is the scheduled layout when it was picked
  const picked = ref<{ key: LayoutKey, from: LayoutKey } | null>(null)
  watch(scheduled, (key) => {
    if (picked.value && picked.value.from !== key) picked.value = null
  })

  function pick(key: LayoutKey | null) {
    picked.value = key && isLayoutKey(key) && key !== scheduled.value ? { key, from: scheduled.value } : null
  }

  return {
    // Awaited once in app.vue so SSR renders the right layout
    ready: async () => {
      await request
      if (import.meta.server) rendered.value = scheduled.value
    },
    config,
    scheduled,
    active: computed(() => picked.value?.key ?? scheduled.value),
    picked: computed(() => picked.value !== null),
    pick,
    // A calendar or the schedule changed
    refresh,
    applyConfig: (next: LayoutConfig) => { config.value = next },
  }
})
