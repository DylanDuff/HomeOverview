import type { Device, Light, MediaPlayerState, TodoItem, TodoList } from '#shared/types/home'
import { domainOf, isDeviceDomain } from '#shared/utils/devices'
import type { Presence } from '#shared/types/kiosk'

// Raw Home Assistant shapes → dashboard types. Used by the REST routes and
// the live WebSocket feed so both produce identical data.

export const MEDIA_PLAYER_ENTITY = 'media_player.tv'

export interface HaState {
  entity_id: string
  state: string
  attributes: {
    friendly_name?: string
    // Set on placeholder states HA writes while an entity is unavailable
    restored?: boolean
    // bitmask of the domain's entity features (todo: see TODO_FEATURES)
    supported_features?: number
    // light
    brightness?: number | null
    color_mode?: string | null
    color_temp_kelvin?: number | null
    min_color_temp_kelvin?: number
    max_color_temp_kelvin?: number
    hs_color?: [number, number] | null
    rgb_color?: [number, number, number] | null
    supported_color_modes?: string[]
    // climate
    current_temperature?: number | null
    temperature?: number | null
    min_temp?: number
    max_temp?: number
    target_temp_step?: number
    hvac_modes?: string[]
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

// A placeholder state (restored, or no friendly_name at all) can carry the
// wrong name or none; the registry's is then the better one.
export function friendlyName(state: HaState): string {
  const { friendly_name: name, restored } = state.attributes
  const registered = registryEntry(state.entity_id)?.name
  return (restored ? registered ?? name : name ?? registered) ?? prettyEntityId(state.entity_id)
}

const COLOR_MODES = ['hs', 'xy', 'rgb', 'rgbw', 'rgbww']

export function toLight(state: HaState): Light {
  const attributes = state.attributes
  const modes = attributes.supported_color_modes ?? []
  const { min_color_temp_kelvin: min, max_color_temp_kelvin: max } = attributes
  return {
    entityId: state.entity_id,
    name: friendlyName(state),
    state: state.state as Light['state'],
    brightness: attributes.brightness ?? null,
    // Every mode except plain on/off supports brightness
    dimmable: modes.some(mode => mode !== 'onoff'),
    temperatureRange: modes.includes('color_temp') && min && max ? { min, max } : null,
    supportsColor: modes.some(mode => COLOR_MODES.includes(mode)),
    supportsWhite: modes.includes('white'),
    colorMode: attributes.color_mode ?? null,
    colorTempKelvin: attributes.color_temp_kelvin ?? null,
    hue: attributes.hs_color?.[0] ?? null,
    rgb: attributes.rgb_color ?? null,
  }
}

// HA states that mean "doing its thing" for each device domain
const ACTIVE_STATES = new Set(['on', 'open', 'opening'])

export function isDeviceEntity(state: HaState): boolean {
  return isDeviceDomain(domainOf(state.entity_id))
}

// Only call for isDeviceEntity states
export function toDevice(state: HaState): Device {
  const domain = domainOf(state.entity_id) as Device['domain']
  const attributes = state.attributes
  const available = state.state !== 'unavailable' && state.state !== 'unknown'
  return {
    entityId: state.entity_id,
    domain,
    name: friendlyName(state),
    state: state.state,
    available: available || domain === 'scene', // a never-activated scene is "unknown"
    active: domain === 'climate' ? available && state.state !== 'off' : ACTIVE_STATES.has(state.state),
    climate: domain === 'climate'
      ? {
          current: attributes.current_temperature ?? null,
          target: attributes.temperature ?? null,
          min: attributes.min_temp ?? 16,
          max: attributes.max_temp ?? 30,
          step: attributes.target_temp_step ?? 0.5,
          modes: attributes.hvac_modes ?? [],
        }
      : null,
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

// TodoListEntityFeature bits for the item fields a list can store
const TODO_FEATURES = { dueDate: 16, dueTime: 32, description: 64 }

export function toTodoList(state: HaState, items: HaTodoItem[]): TodoList {
  const features = state.attributes.supported_features ?? 0
  return {
    entityId: state.entity_id,
    name: friendlyName(state),
    supports: {
      dueDate: Boolean(features & TODO_FEATURES.dueDate),
      dueTime: Boolean(features & TODO_FEATURES.dueTime),
      description: Boolean(features & TODO_FEATURES.description),
    },
    items: items.map(toTodoItem),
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
