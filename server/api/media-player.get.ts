const ENTITY_ID = 'media_player.tv'

export interface MediaPlayerState {
  entityId: string
  name: string
  state: 'playing' | 'paused' | 'idle' | 'off' | 'standby' | 'unavailable'
  title: string | null
  artist: string | null
  volume: number | null  // 0–1
  muted: boolean
}

interface HaMediaState {
  entity_id: string
  state: string
  attributes: {
    friendly_name?: string
    media_title?: string
    media_artist?: string
    volume_level?: number
    is_volume_muted?: boolean
  }
}

export default cached(async (): Promise<MediaPlayerState> => {
  const raw = await haFetch<HaMediaState>(`/api/states/${ENTITY_ID}`)

  return {
    entityId: raw.entity_id,
    name: raw.attributes.friendly_name ?? raw.entity_id,
    state: raw.state as MediaPlayerState['state'],
    title: raw.attributes.media_title ?? null,
    artist: raw.attributes.media_artist ?? null,
    volume: raw.attributes.volume_level ?? null,
    muted: raw.attributes.is_volume_muted ?? false,
  }
}, 5) // 5 seconds
