import type { Device } from '#shared/types/home'
import type { SolarIconName } from '~/utils/solarIcons'

// How each HA domain reads on the side panel and in the Settings picker

const DOMAINS: Record<string, { label: string, icon: SolarIconName }> = {
  light: { label: 'Light', icon: 'lightbulb' },
  media_player: { label: 'TV', icon: 'tv' },
  switch: { label: 'Switch', icon: 'power' },
  input_boolean: { label: 'Toggle', icon: 'power' },
  fan: { label: 'Fan', icon: 'wind' },
  cover: { label: 'Cover', icon: 'window-frame' },
  climate: { label: 'Climate', icon: 'temperature' },
  scene: { label: 'Scene', icon: 'magic-stick-3' },
  script: { label: 'Script', icon: 'play' },
}

export function domainLabel(domain: string): string {
  return DOMAINS[domain]?.label ?? domain
}

export function domainIcon(domain: string): SolarIconName {
  return DOMAINS[domain]?.icon ?? 'power'
}

const HVAC_MODE_LABELS: Record<string, string> = {
  off: 'Off',
  heat: 'Heat',
  cool: 'Cool',
  heat_cool: 'Auto',
  auto: 'Auto',
  dry: 'Dry',
  fan_only: 'Fan',
}

export function hvacModeLabel(mode: string): string {
  return HVAC_MODE_LABELS[mode] ?? mode
}

export function formatTemperature(value: number): string {
  return `${Number.isInteger(value) ? value : value.toFixed(1)}°`
}

export function deviceIcon(device: Device): SolarIconName {
  if (device.domain === 'climate' && device.state === 'heat') return 'fire'
  if (device.domain === 'climate' && device.state === 'cool') return 'snowflake'
  return domainIcon(device.domain)
}

// Secondary line on the tile, if any
export function deviceDetail(device: Device): string | undefined {
  if (!device.available) return 'Unavailable'
  const climate = device.climate
  if (climate) {
    if (device.active) return [hvacModeLabel(device.state), climate.target === null ? null : formatTemperature(climate.target)].filter(Boolean).join(' · ')
    return climate.current === null ? 'Off' : `Off · ${formatTemperature(climate.current)} inside`
  }
  if (device.domain === 'cover') return device.state[0]!.toUpperCase() + device.state.slice(1)
  if (device.domain === 'script' && device.active) return 'Running'
  return undefined
}
