import type { MediaPlayerState } from '#shared/types/home'

export type { MediaPlayerState }

export const useMediaPlayerStore = defineStore('mediaPlayer', () => {
  const app = useAppStore()
  const request = useFetch<MediaPlayerState>(() => `/api/media-player?_v=${app.bust}`)
  const { data: player, status } = request
  const optimisticState = ref<'playing' | 'paused' | null>(null)

  const displayState = computed(() => optimisticState.value ?? player.value?.state)

  async function send(action: string) {
    await $fetch('/api/media-player', { method: 'POST', body: { action } })
  }

  async function playPause() {
    if (!player.value) return
    optimisticState.value = displayState.value === 'playing' ? 'paused' : 'playing'
    await send('play_pause')
    optimisticState.value = null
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
    displayState,
    playPause,
    next: () => send('next'),
    previous: () => send('previous'),
    volumeUp: () => send('volume_up'),
    volumeDown: () => send('volume_down'),
  }
})
