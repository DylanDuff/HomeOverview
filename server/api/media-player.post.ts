type MediaAction =
  | { action: 'turn_on' | 'turn_off' | 'volume_up' | 'volume_down' }
  | { action: 'mute', muted: boolean }

const SERVICE: Record<MediaAction['action'], string> = {
  turn_on: 'turn_on',
  turn_off: 'turn_off',
  volume_up: 'volume_up',
  volume_down: 'volume_down',
  mute: 'volume_mute',
}

export default defineEventHandler(async (event) => {
  const body = await readBody<MediaAction>(event)
  if (!(body.action in SERVICE)) throw createError({ statusCode: 400, message: 'Unknown action' })

  await haFetch(`/api/services/media_player/${SERVICE[body.action]}`, {
    method: 'POST',
    body: {
      entity_id: MEDIA_PLAYER_ENTITY,
      ...(body.action === 'mute' ? { is_volume_muted: body.muted } : {}),
    },
  })

  return { ok: true }
})
