type MediaAction =
  | { action: 'play_pause' }
  | { action: 'next' }
  | { action: 'previous' }
  | { action: 'volume_up' }
  | { action: 'volume_down' }

const SERVICE: Record<MediaAction['action'], string> = {
  play_pause: 'media_play_pause',
  next: 'media_next_track',
  previous: 'media_previous_track',
  volume_up: 'volume_up',
  volume_down: 'volume_down',
}

const ENTITY_ID = 'media_player.tv'

export default defineEventHandler(async (event) => {
  const { action } = await readBody<MediaAction>(event)

  await haFetch(`/api/services/media_player/${SERVICE[action]}`, {
    method: 'POST',
    body: { entity_id: ENTITY_ID },
  })

  return { ok: true }
})
