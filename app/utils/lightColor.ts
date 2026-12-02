import type { Light, LightColor } from '#shared/types/home'

// Colour presets for a light's adjust overlay. Swatch colours are the
// light's own output (data), not UI colours, so they're computed here
// rather than taken from the theme.

export type Rgb = [number, number, number]

export interface LightSwatch {
  key: string
  label: string
  color: LightColor
  rgb: Rgb
}

const WHITE_TEMPERATURES = [2200, 2700, 3500, 4500, 6000]
const HUES: { hue: number, label: string }[] = [
  { hue: 0, label: 'Red' },
  { hue: 30, label: 'Orange' },
  { hue: 55, label: 'Yellow' },
  { hue: 120, label: 'Green' },
  { hue: 185, label: 'Cyan' },
  { hue: 230, label: 'Blue' },
  { hue: 275, label: 'Purple' },
  { hue: 320, label: 'Pink' },
]
// How close the light's reported value must be for its swatch to read as current
const KELVIN_TOLERANCE = 150
const HUE_TOLERANCE = 12

const clampByte = (value: number) => Math.round(Math.min(255, Math.max(0, value)))

// Black-body approximation (Tanner Helland), good enough for a swatch
export function kelvinToRgb(kelvin: number): Rgb {
  const t = kelvin / 100
  const red = t <= 66 ? 255 : 329.698727446 * (t - 60) ** -0.1332047592
  const green = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * (t - 60) ** -0.0755148492
  const blue = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307
  return [clampByte(red), clampByte(green), clampByte(blue)]
}

// Full saturation, full value, as HA renders hs_color [hue, 100]
export function hueToRgb(hue: number): Rgb {
  const channel = (offset: number) => {
    const k = (offset + hue / 60) % 6
    return clampByte(255 * (1 - Math.max(0, Math.min(k, 4 - k, 1))))
  }
  return [channel(5), channel(3), channel(1)]
}

export function swatchesFor(light: Light): LightSwatch[] {
  const swatches: LightSwatch[] = []
  const range = light.temperatureRange
  if (range) {
    const kelvins = [...new Set(WHITE_TEMPERATURES.map(k => Math.min(range.max, Math.max(range.min, k))))]
    for (const kelvin of kelvins) {
      swatches.push({ key: `k${kelvin}`, label: `${kelvin}K`, color: { colorTempKelvin: kelvin }, rgb: kelvinToRgb(kelvin) })
    }
  }
  else if (light.supportsWhite) {
    swatches.push({ key: 'white', label: 'White', color: { white: true }, rgb: kelvinToRgb(4000) })
  }
  if (light.supportsColor) {
    for (const { hue, label } of HUES) {
      swatches.push({ key: `h${hue}`, label, color: { hue }, rgb: hueToRgb(hue) })
    }
  }
  return swatches
}

function hueDistance(a: number, b: number): number {
  const difference = Math.abs(a - b) % 360
  return Math.min(difference, 360 - difference)
}

export function isCurrentSwatch(light: Light, swatch: LightSwatch): boolean {
  if (light.state !== 'on') return false
  const color = swatch.color
  if ('colorTempKelvin' in color) {
    return light.colorMode === 'color_temp' && light.colorTempKelvin !== null
      && Math.abs(light.colorTempKelvin - color.colorTempKelvin) <= KELVIN_TOLERANCE
  }
  if ('hue' in color) {
    return light.colorMode !== 'color_temp' && light.colorMode !== 'white' && light.hue !== null
      && hueDistance(light.hue, color.hue) <= HUE_TOLERANCE
  }
  return light.colorMode === 'white'
}

export function rgbCss([red, green, blue]: Rgb): string {
  return `rgb(${red}, ${green}, ${blue})`
}

// Relative luminance above half: dark text/icons read better on it
export function isLightRgb([red, green, blue]: Rgb): boolean {
  return (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255 > 0.5
}
