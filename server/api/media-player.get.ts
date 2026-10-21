import type { MediaPlayerState } from '#shared/types/home'

// Initial load / manual refresh. Live changes arrive via /api/ha/stream.
export default cached(async (): Promise<MediaPlayerState> => {
  return toMediaPlayer(await haFetch<HaState>(`/api/states/${MEDIA_PLAYER_ENTITY}`))
}, 5) // 5 seconds
