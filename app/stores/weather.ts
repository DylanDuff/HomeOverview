export interface WeatherCondition {
  id: number
  icon: string
  main: string
  description: string
}

export interface ForecastEntry {
  dt: number
  dt_txt: string
  pop: number
  sys: { pod: 'd' | 'n' }
  main: {
    temp: number
    temp_min: number
    temp_max: number
    feels_like: number
    humidity: number
    pressure: number
    dew_point: number
    sea_level: number
    grnd_level: number
    temp_kf: number
  }
  wind: { deg: number; speed: number; gust: number }
  clouds: { all: number }
  weather: WeatherCondition[]
  visibility: number
  rain?: { '3h': number }
}

export interface WeatherData {
  cod: string
  message: number
  cnt: number
  city: {
    id: number
    name: string
    country: string
    population: number
    timezone: number
    sunrise: number
    sunset: number
    coord: { lat: number; lon: number }
  }
  list: ForecastEntry[]
}

export const useWeatherStore = defineStore('weather', () => {
  const app = useAppStore()
  const request = useFetch<WeatherData>(() => `/api/weather?_v=${app.bust}`)
  const { data, status, error } = request

  const { hour } = useDateTime()

  // Forecast entry closest to now (entries are 3 hours apart)
  const current = computed<ForecastEntry | null>(() => {
    void hour.value // re-evaluate as the clock ticks, not only on refetch
    if (!data.value) return null
    const now = Math.floor(Date.now() / 1000)
    return data.value.list.reduce((closest, entry) =>
      Math.abs(entry.dt - now) < Math.abs(closest.dt - now) ? entry : closest,
    )
  })

  return {
    // Awaited once in app.vue so SSR renders with data (see there)
    ready: () => request,
    data,
    current,
    pending: computed(() => status.value === 'pending'),
    error,
  }
})
