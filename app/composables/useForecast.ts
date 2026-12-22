import type { SolarIconName } from '~/utils/solarIcons'
import type { ForecastEntry, WeatherCondition } from '~/stores/weather'

// OpenWeatherMap 3-hourly forecast → current conditions plus one summary
// per local day (city timezone).

export interface DaySummary {
  key: string // YYYY-MM-DD
  label: string // "Today", "Thu"
  isToday: boolean
  high: number
  low: number
  pop: number // max rain chance, %
  condition: WeatherCondition
  pod: 'd' | 'n'
}

export function conditionIcon(condition: WeatherCondition, pod: 'd' | 'n'): SolarIconName {
  const id = condition.id
  if (id >= 200 && id < 300) return 'cloud-bolt'
  if (id >= 300 && id < 600) return 'cloud-rain'
  if (id >= 600 && id < 700) return 'cloud-snowfall'
  if (id >= 700 && id < 800) return 'wind'
  if (id === 800) return pod === 'n' ? 'moon' : 'sun-2'
  if (id === 801) return pod === 'n' ? 'cloudy-moon' : 'cloud-sun-2'
  return 'cloud'
}

function localDateStr(dt: number, tz: number): string {
  return new Date((dt + tz) * 1000).toISOString().slice(0, 10)
}

export function useForecast() {
  const { data: weather, current, pending, error } = storeToRefs(useWeatherStore())

  const days = computed<DaySummary[]>(() => {
    if (!weather.value) return []
    const { list, city } = weather.value
    const tz = city.timezone
    const todayStr = localDateStr(Math.floor(Date.now() / 1000), tz)

    const dayMap = new Map<string, ForecastEntry[]>()
    for (const entry of list) {
      const key = localDateStr(entry.dt, tz)
      dayMap.set(key, [...(dayMap.get(key) ?? []), entry])
    }

    return [...dayMap.entries()].map(([dateStr, entries]) => {
      const daytime = entries.find(e => e.sys.pod === 'd') ?? entries[0]!
      const isToday = dateStr === todayStr
      return {
        key: dateStr,
        label: isToday ? 'Today' : new Date(`${dateStr}T12:00:00Z`).toLocaleDateString('en-AU', { weekday: 'short' }),
        isToday,
        high: Math.round(Math.max(...entries.map(e => e.main.temp_max))),
        low: Math.round(Math.min(...entries.map(e => e.main.temp_min))),
        pop: Math.round(Math.max(...entries.map(e => e.pop)) * 100),
        condition: daytime.weather[0]!,
        pod: daytime.sys.pod,
      }
    })
  })

  return {
    current,
    days,
    // Late at night today's forecast entries can all be in the past
    today: computed(() => days.value.find(day => day.isToday) ?? null),
    upcoming: computed(() => days.value.filter(day => !day.isToday)),
    pending,
    error,
  }
}
