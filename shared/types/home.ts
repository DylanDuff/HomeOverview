import type { EmailFeed } from '#shared/types/email'
import type { Presence, ScreenCommand } from '#shared/types/kiosk'
import type { PublishedSummary } from '#shared/types/summary'
import type { ThemeId } from '#shared/types/theme'

// Home Assistant entities as the dashboard sees them. Shared by the REST
// routes, the live stream (server/utils/haLive.ts) and the client stores.

export interface Light {
  entityId: string
  name: string
  state: 'on' | 'off' | 'unavailable'
  brightness: number | null // 0-255, null while off
  colorTemp: number | null // mireds
  dimmable: boolean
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

export interface TodoList {
  entityId: string
  name: string
  items: TodoItem[]
}

// One message on GET /api/ha/stream (SSE event name: "update")
export type HomeUpdate =
  | { kind: 'light', light: Light }
  | { kind: 'media', player: MediaPlayerState }
  | { kind: 'todo', list: TodoList }
  | { kind: 'summary', summary: PublishedSummary }
  | { kind: 'emails', feed: EmailFeed }
  | { kind: 'presence', presence: Presence }
  | { kind: 'screen', command: ScreenCommand }
  | { kind: 'theme', theme: ThemeId }
  // The feed list changed: reload News
  | { kind: 'news' }
  // The household theme changed (Settings or Home Assistant)
  | { kind: 'theme', theme: ThemeId }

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
