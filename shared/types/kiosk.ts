import type { FrameSettings } from '#shared/utils/deviceSettings'

// The Home HQ kiosk (Android WebView on the wall frame) and the screen
// control around it. Bridge reference: docs/kiosk.md.

export type ScreenState = 'awake' | 'dim' | 'off'

// Sent from MCP (control_screen) to dashboards over the live stream; only a
// page running inside the kiosk can act on it
export type ScreenCommand =
  | { action: 'wake' }
  | { action: 'dim' | 'sleep', wakeAt?: number } // epoch ms
  | { action: 'brightness', level: number } // 0–1, or -1 for the system setting

// The frame's last reported screen state and per-device settings
export interface FrameStatus {
  screen: ScreenState
  brightness: number | null // 0–1; null follows the system setting
  // Null until a frame running this version reports
  settings: FrameSettings | null
  reportedAt: string
}

// Someone (person.*) or something (motion/occupancy sensor) being present
export interface Presence {
  entityId: string
  name: string
  present: boolean
}
