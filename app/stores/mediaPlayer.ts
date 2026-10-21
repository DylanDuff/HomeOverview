import type { MediaPlayerState } from '#shared/types/home'

export type { MediaPlayerState }

export const useMediaPlayerStore = defineStore('mediaPlayer', () => {
  const app = useAppStore()
  const request = useFetch<MediaPlayerState>(() => `/api/media-player?_v=${app.bust}`)
  const { data: player, status } = request
  // Power / mute pressed but not yet confirmed by HA (live stream or refetch)
  const optimisticOn = ref<boolean | null>(null)
  const optimisticMuted = ref<boolean | null>(null)

  const UNPOWERED = ['off', 'standby', 'unavailable']
  const isOn = computed(() => optimisticOn.value ?? (player.value ? !UNPOWERED.includes(player.value.state) : false))
  const isMuted = computed(() => optimisticMuted.value ?? player.value?.muted ?? false)
  const isAvailable = computed(() => player.value !== null && player.value?.state !== 'unavailable')

  async function send(body: Record<string, unknown>) {
    await $fetch('/api/media-player', { method: 'POST', body })
  }

  async function togglePower() {
    const next = !isOn.value
    optimisticOn.value = next
    try {
      await send({ action: next ? 'turn_on' : 'turn_off' })
    }
    finally {
      optimisticOn.value = null
    }
  }

  async function toggleMute() {
    const next = !isMuted.value
    optimisticMuted.value = next
    try {
      await send({ action: 'mute', muted: next })
    }
    finally {
      optimisticMuted.value = null
    }
  }

  function applyPlayer(state: MediaPlayerState) {
    player.value = state
  }

  return {
    // Awaited once in app.vue so SSR renders with data (see there)
    ready: () => request,
    // Live updates from /api/ha/stream (plugins/haLive.client.ts)
    applyPlayer,
    player,
    pending: computed(() => status.value === 'pending'),
    isOn,
    isMuted,
    isAvailable,
    togglePower,
    toggleMute,
    volumeUp: () => send({ action: 'volume_up' }),
    volumeDown: () => send({ action: 'volume_down' }),
  }
})
