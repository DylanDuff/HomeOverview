import type { FrameStatus, ScreenState } from '#shared/types/kiosk'
import type { FrameSettings } from '#shared/utils/deviceSettings'

// Last screen state and settings reported by the kiosk (POST /api/kiosk/state). In memory:
// after a server restart it's unknown until the frame reports again.
// Listeners (the MQTT bridge) hear every report.

type Listener = (status: FrameStatus) => void

let status: FrameStatus | null = null
const listeners = new Set<Listener>()

export function setFrameStatus(screen: ScreenState, brightness: number | null, settings: FrameSettings | null): FrameStatus {
  status = { screen, brightness, settings, reportedAt: new Date().toISOString() }
  for (const listener of listeners) listener(status)
  return status
}

export function getFrameStatus(): FrameStatus | null {
  return status
}

export function onFrameStatus(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
