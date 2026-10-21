import type { Light, MediaPlayerState, TodoItem } from '#shared/types/home'
import type { Presence } from '#shared/types/kiosk'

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
    // binary_sensor
    device_class?: string
    // media_player
    media_title?: string
    media_artist?: string
    app_id?: string
    app_name?: string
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

// Android TV package ids → display names. app_name from the Android TV
// Remote integration is the package id unless renamed in HA's options.
const APP_NAMES: Record<string, string> = {
  'com.netflix.ninja': 'Netflix',
  'com.google.android.youtube.tv': 'YouTube',
  'com.google.android.youtube.tvkids': 'YouTube Kids',
  // Custom YouTube client on the living room TV
  'com.utv.runtime': 'YouTube',
  'com.disney.disneyplus': 'Disney+',
  'com.amazon.amazonvideo.livingroom': 'Prime Video',
  'au.com.stan.and': 'Stan',
  'au.net.abc.iview': 'ABC iview',
  'com.sbs.ondemand.tv': 'SBS On Demand',
  'au.com.streamotion.ares.tv': 'Kayo',
  'au.com.streamotion.binge.tv': 'Binge',
  'com.plexapp.android': 'Plex',
  'com.spotify.tv.android': 'Spotify',
  'com.apple.atve.androidtv.appletv': 'Apple TV',
  'com.google.android.tvlauncher': 'Home',
}

// A friendly name, or null when only an unrecognised package id is known
function appName(state: HaState): string | null {
  const { app_id: id, app_name: name } = state.attributes
  if (id && APP_NAMES[id]) return APP_NAMES[id]
  // HA lets you rename apps; anything that isn't a package id is a real name
  if (name && !/^[a-z0-9_]+(\.[a-z0-9_]+)+$/i.test(name)) return name
  return null
}

export function toMediaPlayer(state: HaState): MediaPlayerState {
  return {
    entityId: state.entity_id,
    name: friendlyName(state),
    state: state.state as MediaPlayerState['state'],
    app: appName(state),
    title: state.attributes.media_title ?? null,
    artist: state.attributes.media_artist ?? null,
    volume: state.attributes.volume_level ?? null,
    muted: state.attributes.is_volume_muted ?? false,
  }
}

const PRESENCE_SENSOR_CLASSES = new Set(['motion', 'occupancy', 'presence'])

// People, and motion/occupancy/presence sensors, can drive screen dimming
export function isPresenceEntity(state: HaState): boolean {
  if (state.entity_id.startsWith('person.')) return true
  return state.entity_id.startsWith('binary_sensor.') && PRESENCE_SENSOR_CLASSES.has(state.attributes.device_class ?? '')
}

export function toPresence(state: HaState): Presence {
  return {
    entityId: state.entity_id,
    name: friendlyName(state),
    // person: 'home'; binary_sensor: 'on'
    present: state.state === 'home' || state.state === 'on',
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
