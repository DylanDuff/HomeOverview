import type { BackdropPhoto } from '#shared/types/backdrop'
import type { ArrFeed } from '#shared/types/arr'
import type { EmailFeed } from '#shared/types/email'
import type { Presence, ScreenCommand } from '#shared/types/kiosk'
import type { FrameSettings } from '#shared/utils/deviceSettings'
import type { SeerrFeed } from '#shared/types/seerr'
import type { PublishedSummary } from '#shared/types/summary'
import type { ThemeId } from '#shared/types/theme'
import type { SavedThemeColours } from '#shared/utils/themeColours'
import type { SidePages } from '#shared/utils/sidePages'
import type { LayoutConfig } from '#shared/utils/layouts'

// Home Assistant entities as the dashboard sees them. Shared by the REST
// routes, the live stream (server/utils/haLive.ts) and the client stores.

export interface Light {
  entityId: string
  name: string
  state: 'on' | 'off' | 'unavailable'
  brightness: number | null // 0-255, null while off
  // What the light can do, from supported_color_modes
  dimmable: boolean
  // Kelvin range when it has a white temperature, else null
  temperatureRange: { min: number, max: number } | null
  // hs / xy / rgb* modes
  supportsColor: boolean
  // A separate white channel ("white" mode) without a temperature
  supportsWhite: boolean
  // Current output, null while off or not reported
  colorMode: string | null
  colorTempKelvin: number | null
  hue: number | null // 0-360, from hs_color
  rgb: [number, number, number] | null
}

// A colour to set (POST /api/lights); one kind at a time
export type LightColor = { colorTempKelvin: number } | { hue: number } | { white: true }

// Anything the side panel can show besides lights and the TV
export const DEVICE_DOMAINS = ['switch', 'input_boolean', 'fan', 'cover', 'climate', 'scene', 'script'] as const
export type DeviceDomain = typeof DEVICE_DOMAINS[number]

export interface ClimateState {
  current: number | null // measured temperature
  target: number | null
  min: number
  max: number
  step: number
  modes: string[] // hvac_modes, e.g. ['off', 'cool', 'heat']
}

export interface Device {
  entityId: string
  domain: DeviceDomain
  name: string
  // Raw HA state ("on", "open", "cool"…); scenes report a timestamp
  state: string
  available: boolean
  // On, open, running or (climate) not off
  active: boolean
  climate: ClimateState | null
}

// Things POST /api/devices can do. tapAction() (shared/utils/devices.ts)
// picks the one a tap on a tile means.
export type DeviceAction = 'toggle' | 'turn_on' | 'turn_off' | 'set_temperature' | 'set_hvac_mode'

// One entity HA has that the panel could show (GET /api/ha/entities)
export interface PanelCandidate {
  entityId: string
  name: string
  domain: string
  area: string | null
}

export interface MediaPlayerState {
  entityId: string
  name: string
  state: 'on' | 'playing' | 'paused' | 'idle' | 'off' | 'standby' | 'unavailable'
  // Friendly name of the foreground app ("Netflix"), null if unknown
  app: string | null
  title: string | null
  artist: string | null
  volume: number | null // 0–1
  muted: boolean
}

export interface TodoItem {
  uid: string
  summary: string
  status: 'needs_action' | 'completed'
  description: string | null
  due: string | null
}

// Which optional item fields the list's integration can store
// (Local To-do: all; Shopping list: none)
export interface TodoSupports {
  dueDate: boolean
  dueTime: boolean
  description: boolean
}

export interface TodoList {
  entityId: string
  name: string
  supports: TodoSupports
  items: TodoItem[]
}

// One message on GET /api/ha/stream (SSE event name: "update")
export type HomeUpdate =
  | { kind: 'light', light: Light }
  | { kind: 'device', device: Device }
  // The household's side panel layout changed (GET /api/ha/panel)
  | { kind: 'panel', entities: string[] }
  | { kind: 'media', player: MediaPlayerState }
  | { kind: 'todo', list: TodoList }
  | { kind: 'summary', summary: PublishedSummary }
  | { kind: 'emails', feed: EmailFeed }
  // Seerr's pending requests changed (polled, or approved/declined here)
  | { kind: 'seerr', feed: SeerrFeed }
  // Sonarr / Radarr downloads, calendar or imports changed (polled)
  | { kind: 'arr', feed: ArrFeed }
  | { kind: 'presence', presence: Presence }
  | { kind: 'screen', command: ScreenCommand }
  // Change the wall frame's own settings (MCP update_settings); only the
  // frame applies it, then reports them back
  | { kind: 'frameSettings', settings: Partial<FrameSettings> }
  // The feed list changed: reload News
  | { kind: 'news' }
  // Which calendars are shown changed: reload the calendar
  | { kind: 'calendar' }
  // The side panel's page order, or which pages are hidden, changed
  // (GET /api/side-pages)
  | ({ kind: 'pages' } & SidePages)
  // The household theme changed (Settings or Home Assistant)
  | { kind: 'theme', theme: ThemeId }
  // The household changed a theme's own colours; every theme's, not a patch
  | { kind: 'themeColours', colours: SavedThemeColours }
  // The background photo changed (settings, or topic rotation)
  | { kind: 'backdrop', photo: BackdropPhoto | null }
  // The layout schedule changed (Settings > Layouts)
  | { kind: 'layouts', config: LayoutConfig }
  // The dashboard's settings button was shown or hidden (Settings > Appearance)
  | ({ kind: 'settingsButton' } & SettingsButton)

// Whether the dashboard shows its settings button (GET/PUT /api/settings-button)
export interface SettingsButton {
  visible: boolean
}

// A Home Assistant calendar and whether the dashboard shows it
// (GET/PUT /api/calendars)
export interface CalendarSource {
  entityId: string
  name: string
  shown: boolean
}

export interface CalendarEvent {
  uid: string
  calendarId: string
  calendarName: string
  title: string
  // ISO 8601. All-day events use YYYY-MM-DD, with `end` exclusive (HA/iCal)
  start: string
  end: string
  allDay: boolean
  location: string | null
}
