import { DEVICE_DOMAINS, type Device, type DeviceAction, type DeviceDomain } from '#shared/types/home'

// Domain rules shared by the server (validation, HA services) and the
// client (what a tap does).

// Every domain the side panel can show
export const PANEL_DOMAINS: readonly string[] = ['light', 'media_player', ...DEVICE_DOMAINS]

export function domainOf(entityId: string): string {
  return entityId.slice(0, entityId.indexOf('.'))
}

export function isDeviceDomain(domain: string): domain is DeviceDomain {
  return (DEVICE_DOMAINS as readonly string[]).includes(domain)
}

// Actions each domain accepts on POST /api/devices
export const DEVICE_ACTIONS: Record<DeviceDomain, readonly DeviceAction[]> = {
  switch: ['toggle', 'turn_on', 'turn_off'],
  input_boolean: ['toggle', 'turn_on', 'turn_off'],
  fan: ['toggle', 'turn_on', 'turn_off'],
  cover: ['toggle'],
  climate: ['turn_on', 'turn_off', 'set_temperature', 'set_hvac_mode'],
  // Activating is the only thing a scene does. A script's toggle would
  // stop it mid-run, so a tap always starts it.
  scene: ['turn_on'],
  script: ['turn_on'],
}

export function tapAction(device: Device): DeviceAction {
  if (device.domain === 'scene' || device.domain === 'script') return 'turn_on'
  if (device.domain === 'climate') return device.active ? 'turn_off' : 'turn_on'
  return 'toggle'
}

// What the tile reads as while `action` is on its way to HA. A scene
// lights up for that moment, then reads as inactive again.
export function expectedActive(device: Device, action: DeviceAction): boolean {
  if (action === 'toggle') return !device.active
  return action !== 'turn_off'
}
