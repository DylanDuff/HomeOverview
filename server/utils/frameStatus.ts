import type { FrameStatus, ScreenState } from '#shared/types/kiosk'

// Last screen state reported by the kiosk (POST /api/kiosk/state). In memory:
// after a server restart it's unknown until the frame reports again.
let status: FrameStatus | null = null

export function setFrameStatus(screen: ScreenState): FrameStatus {
  status = { screen, reportedAt: new Date().toISOString() }
  return status
}

export function getFrameStatus(): FrameStatus | null {
  return status
}
