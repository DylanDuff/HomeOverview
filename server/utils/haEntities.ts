import type { Light, MediaPlayerState, TodoItem } from '#shared/types/home'

// Raw Home Assistant shapes → dashboard types. Used by the REST routes and
// the live WebSocket feed so both produce identical data.

export const MEDIA_PLAYER_ENTITY = 'media_player.tv'

export interface HaState {
  entity_id: string
  state: string
  attributes: {
    friendly_name?: string
    // light
    brightness?: number
    color_temp?: number
    supported_color_modes?: string[]
    // media_player
    media_title?: string
    media_artist?: string
    volume_level?: number
    is_volume_muted?: boolean
  }
}

export interface HaTodoItem {
  uid: string
  summary: string
  status: string
  description?: string
  due?: string
}

export function friendlyName(state: HaState): string {
  return state.attributes.friendly_name ?? state.entity_id
}

export function toLight(state: HaState): Light {
  return {
    entityId: state.entity_id,
    name: friendlyName(state),
    state: state.state as Light['state'],
    brightness: state.attributes.brightness ?? null,
    colorTemp: state.attributes.color_temp ?? null,
    // Every mode except plain on/off supports brightness
    dimmable: (state.attributes.supported_color_modes ?? []).some(mode => mode !== 'onoff'),
  }
}

export function toMediaPlayer(state: HaState): MediaPlayerState {
  return {
    entityId: state.entity_id,
    name: friendlyName(state),
    state: state.state as MediaPlayerState['state'],
    title: state.attributes.media_title ?? null,
    artist: state.attributes.media_artist ?? null,
    volume: state.attributes.volume_level ?? null,
    muted: state.attributes.is_volume_muted ?? false,
  }
}

export function toTodoItem(item: HaTodoItem): TodoItem {
  return {
    uid: item.uid,
    summary: item.summary,
    status: item.status as TodoItem['status'],
    description: item.description ?? null,
    due: item.due ?? null,
  }
}
