export interface CloudSettings {
  coverage: number
  opacity: number
  speed: number
  scale: number
  altoOpacity: number
  stratusOpacity: number
  sunOpacity: number
}

export interface WeatherPreset {
  label: string
  cloud: CloudSettings
}

// coverage/opacity/speed/scale drive the cumulus layer.
// altoOpacity adds a mid-level altostratus layer behind the cumulus.
// stratusOpacity adds a low uniform grey ceiling in front of everything —
// the primary driver of the overcast/stormy look.
export const weatherPresets = {
  clear: {
    label: 'Clear',
    cloud: { coverage: 0.00, opacity: 0.00, speed: 0.8, scale: 1.0, altoOpacity: 0.00, stratusOpacity: 0.00, sunOpacity: 1.00 },
  },
  sunny: {
    label: 'Sunny',
    cloud: { coverage: 0.18, opacity: 0.60, speed: 0.8, scale: 1.0, altoOpacity: 0.00, stratusOpacity: 0.00, sunOpacity: 0.92 },
  },
  partlyCloudy: {
    label: 'Partly Cloudy',
    cloud: { coverage: 0.38, opacity: 0.72, speed: 1.0, scale: 1.0, altoOpacity: 0.15, stratusOpacity: 0.00, sunOpacity: 0.50 },
  },
  mostlyCloudy: {
    label: 'Mostly Cloudy',
    cloud: { coverage: 0.55, opacity: 0.80, speed: 1.2, scale: 1.1, altoOpacity: 0.55, stratusOpacity: 0.00, sunOpacity: 0.12 },
  },
  overcast: {
    label: 'Overcast',
    cloud: { coverage: 0.65, opacity: 0.85, speed: 1.0, scale: 1.3, altoOpacity: 0.80, stratusOpacity: 0.50, sunOpacity: 0.00 },
  },
  stormy: {
    label: 'Stormy',
    cloud: { coverage: 0.70, opacity: 0.90, speed: 2.8, scale: 0.9, altoOpacity: 0.90, stratusOpacity: 0.82, sunOpacity: 0.00 },
  },
} satisfies Record<string, WeatherPreset>

export type WeatherPresetKey = keyof typeof weatherPresets

const HEAVY_RAIN_IDS = [502, 503, 504, 522, 531]
// Drizzle and light/shower rain: broken cloud, not a full grey ceiling
const LIGHT_RAIN_IDS = [300, 301, 310, 500, 520]

// Maps an OpenWeatherMap condition id to a preset.
// See https://openweathermap.org/weather-conditions
export function presetForCondition(id: number): WeatherPresetKey {
  if (id >= 200 && id < 300) return 'stormy'
  if (HEAVY_RAIN_IDS.includes(id) || id === 771 || id === 781) return 'stormy'
  if (LIGHT_RAIN_IDS.includes(id)) return 'mostlyCloudy'
  if (id >= 300 && id < 700) return 'overcast'
  if (id >= 700 && id < 800) return 'mostlyCloudy'
  if (id === 800) return 'clear'
  if (id === 801) return 'sunny'
  if (id === 802) return 'partlyCloudy'
  if (id === 803) return 'mostlyCloudy'
  return 'overcast'
}

const TRANSITION_MS = 2500

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t
}

export function useWeatherPresets(settings: CloudSettings) {
  let rafId: number | null = null

  function applyPreset(key: WeatherPresetKey, instant = false) {
    const target = weatherPresets[key].cloud
    const start = { ...settings }
    const startTime = performance.now()

    if (rafId !== null) cancelAnimationFrame(rafId)

    if (instant) {
      Object.assign(settings, target)
      rafId = null
      return
    }

    function tick(now: number) {
      const t = easeInOut(Math.min(1, (now - startTime) / TRANSITION_MS))
      settings.coverage      = start.coverage      + (target.coverage      - start.coverage)      * t
      settings.opacity       = start.opacity       + (target.opacity       - start.opacity)       * t
      settings.speed         = start.speed         + (target.speed         - start.speed)         * t
      settings.scale         = start.scale         + (target.scale         - start.scale)         * t
      settings.altoOpacity    = start.altoOpacity    + (target.altoOpacity    - start.altoOpacity)    * t
      settings.stratusOpacity = start.stratusOpacity + (target.stratusOpacity - start.stratusOpacity) * t
      settings.sunOpacity     = start.sunOpacity     + (target.sunOpacity     - start.sunOpacity)     * t
      if (t < 1) rafId = requestAnimationFrame(tick)
      else rafId = null
    }

    rafId = requestAnimationFrame(tick)
  }

  function dispose() {
    if (rafId !== null) cancelAnimationFrame(rafId)
  }

  return { applyPreset, dispose }
}
