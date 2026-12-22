// Per-device preferences (the wall frame keeps its own), saved in
// localStorage by stores/settings.ts. Shared so the server can check what
// the frame reports (POST /api/kiosk/state) and what an agent asks it to
// change (MCP update_settings), with the same rules the page loads with.

import { EFFECTS_MODES, type EffectsMode } from './effects'

export type PanelMode = 'overlay' | 'resize'

export interface DeviceSettings {
  // overlay: panel slides in over the page; only a transform animates
  // resize:  page content narrows in step (animates layout; heavier)
  panelMode: PanelMode
  // Side panel stays open between visits until dismissed
  panelOpen: boolean
  // Performance mode: backdrop blur everywhere (off), not on the frame
  // (auto) or nowhere (fast). Applied as data-lite on <html>
  effects: EffectsMode
  // Kiosk only (plugins/kiosk.client.ts):
  // Screen brightness 0–1; null follows the system setting
  brightness: number | null
  // Nightly screen off/on, "HH:MM" local time; sleepAt null = no schedule
  sleepAt: string | null
  wakeAt: string
  // Dim after this many minutes without a touch; 0 = never
  idleDimMinutes: number
  // Dim while this person/sensor isn't present, wake when they are; null = off
  presenceEntity: string | null
  // Tweakpane panel for tuning the sky scene (time, weather, moon)
  debugPanel: boolean
}

export const DEVICE_SETTINGS_DEFAULTS: DeviceSettings = {
  panelMode: 'resize',
  panelOpen: false,
  effects: 'auto',
  brightness: null,
  sleepAt: null,
  wakeAt: '06:30',
  idleDimMinutes: 0,
  presenceEntity: null,
  debugPanel: false,
}

// The wall frame's settings that it reports to the server and that an agent
// can change remotely (a `frameSettings` update on the live stream).
// Brightness is set with MCP control_screen; debugPanel (a tuning panel)
// is only useful to whoever is standing at the screen.
export const FRAME_SETTING_KEYS = ['effects', 'panelMode', 'panelOpen', 'sleepAt', 'wakeAt', 'idleDimMinutes', 'presenceEntity'] as const
export type FrameSettings = Pick<DeviceSettings, typeof FRAME_SETTING_KEYS[number]>

export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

// Valid values per field, so bad storage or a bad request can't break the page
const VALID: { [K in keyof DeviceSettings]: (value: unknown) => boolean } = {
  panelMode: value => value === 'overlay' || value === 'resize',
  panelOpen: value => typeof value === 'boolean',
  effects: value => (EFFECTS_MODES as readonly unknown[]).includes(value),
  brightness: value => value === null || (typeof value === 'number' && value >= 0 && value <= 1),
  sleepAt: value => value === null || (typeof value === 'string' && TIME_PATTERN.test(value)),
  wakeAt: value => typeof value === 'string' && TIME_PATTERN.test(value),
  idleDimMinutes: value => typeof value === 'number' && value >= 0,
  presenceEntity: value => value === null || typeof value === 'string',
  debugPanel: value => typeof value === 'boolean',
}

// The fields of `input` (any object, from storage or the network) that are
// among `keys` and valid. Everything else is dropped.
export function validDeviceSettings<K extends keyof DeviceSettings>(input: unknown, keys: readonly K[]): Partial<Pick<DeviceSettings, K>> {
  if (typeof input !== 'object' || input === null) return {}
  const source = input as Record<string, unknown>
  const valid: Partial<Pick<DeviceSettings, K>> = {}
  for (const key of keys) {
    if (key in source && VALID[key](source[key])) Object.assign(valid, { [key]: source[key] })
  }
  return valid
}
