<script setup lang="ts">
import type { SolarIconName } from '~/utils/solarIcons'
import type { ForecastEntry, WeatherCondition } from '~/stores/weather'

const { data: weather, current, pending, error } = storeToRefs(useWeatherStore())

function conditionIcon(condition: WeatherCondition, pod: 'd' | 'n'): SolarIconName {
  const id = condition.id
  if (id >= 200 && id < 300) return 'cloud-bolt'
  if (id >= 300 && id < 600) return 'cloud-rain'
  if (id >= 600 && id < 700) return 'cloud-snowfall'
  if (id >= 700 && id < 800) return 'wind'
  if (id === 800) return pod === 'n' ? 'moon' : 'sun-2'
  if (id === 801) return pod === 'n' ? 'cloudy-moon' : 'cloud-sun-2'
  return 'cloud'
}

function windDir(deg: number): string {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW']
  return dirs[Math.round(deg / 22.5) % 16]
}

function localDateStr(dt: number, tz: number): string {
  return new Date((dt + tz) * 1000).toISOString().slice(0, 10)
}

interface DaySummary {
  key: string
  label: string
  isToday: boolean
  high: number
  low: number
  pop: number
  condition: WeatherCondition
  pod: 'd' | 'n'
}

const forecast = computed<DaySummary[]>(() => {
  if (!weather.value) return []
  const { list, city } = weather.value
  const tz = city.timezone
  const todayStr = localDateStr(Math.floor(Date.now() / 1000), tz)

  const dayMap = new Map<string, ForecastEntry[]>()
  for (const entry of list) {
    const key = localDateStr(entry.dt, tz)
    if (!dayMap.has(key)) dayMap.set(key, [])
    dayMap.get(key)!.push(entry)
  }

  return [...dayMap.entries()].map(([dateStr, entries]) => {
    const high = Math.round(Math.max(...entries.map(e => e.main.temp_max)))
    const low = Math.round(Math.min(...entries.map(e => e.main.temp_min)))
    const pop = Math.round(Math.max(...entries.map(e => e.pop)) * 100)
    const daytime = entries.find(e => e.sys.pod === 'd') ?? entries[0]!
    const isToday = dateStr === todayStr
    const label = isToday
      ? 'Today'
      : new Date(dateStr + 'T12:00:00Z').toLocaleDateString('en-AU', { weekday: 'short' })
    return { key: dateStr, label, isToday, high, low, pop, condition: daytime.weather[0]!, pod: daytime.sys.pod }
  })
})
</script>

<template>
  <div class="overview-pane_group">
    <div class="divider-label">
      <AppIcon name="cloud-sun-2" :size="13" />
      Weather
    </div>

    <template v-if="pending">
      <div class="weather-layout">
        <div class="skeleton skeleton--current" />
        <div class="forecast-list">
          <div v-for="n in 5" :key="n" class="skeleton skeleton--day" />
        </div>
      </div>
    </template>

    <template v-else-if="error || !weather">
      <p class="status-msg">Failed to load weather.</p>
    </template>

    <template v-else>
      <div class="weather-layout">
        <div v-if="current" class="weather-current">
          <div class="weather-current__main">
            <AppIcon :name="conditionIcon(current.weather[0]!, current.sys.pod)" :size="44" class="condition-icon" />
            <span class="weather-current__temp">{{ Math.round(current.main.temp) }}°</span>
          </div>
          <span class="weather-current__desc">{{ current.weather[0]!.description }}</span>
          <div class="weather-current__meta">
            <span>Feels like {{ Math.round(current.main.feels_like) }}°</span>
            <span>{{ current.main.humidity }}% humidity</span>
            <span>{{ current.wind.speed.toFixed(1) }} m/s {{ windDir(current.wind.deg) }}</span>
          </div>
        </div>

        <ul class="forecast-list">
          <li v-for="day in forecast" :key="day.key" class="forecast-row" :class="{ 'forecast-row--today': day.isToday }">
            <span class="forecast-row__label">{{ day.label }}</span>
            <AppIcon :name="conditionIcon(day.condition, day.pod)" :size="26" class="condition-icon" />
            <span class="forecast-row__temps">
              <span class="forecast-row__high">{{ day.high }}°</span>
              <span class="forecast-row__low">{{ day.low }}°</span>
            </span>
            <!-- Always rendered (hidden at 0%) so every day's rows line up -->
            <span class="forecast-row__pop" :class="{ 'forecast-row__pop--none': day.pop === 0 }">
              <AppIcon name="waterdrop" :size="14" />{{ day.pop }}%
            </span>
          </li>
        </ul>
      </div>
    </template>
  </div>
</template>

<style scoped>
.status-msg {
  font-size: var(--text-xs);
  opacity: 0.5;
}

.weather-layout {
  display: grid;
  grid-template-columns: 1fr 4fr;
  justify-content: start;
  gap: 2rem;
  align-items: start;
}

.weather-current {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.weather-current__main {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.condition-icon {
  color: var(--white-trans-70);
  flex-shrink: 0;
}

.weather-current__temp {
  font-size: var(--text-5xl);
  font-weight: 300;
  letter-spacing: -1px;
  color: white;
  line-height: 1;
}

.weather-current__desc {
  font-size: var(--text-base);
  color: var(--white-trans-60);
  text-transform: capitalize;
}

.weather-current__meta {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  margin-top: 0.25rem;
  font-size: var(--text-sm);
  color: var(--white-trans-50);
}

.forecast-list {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 0.2rem;
  list-style: none;
  padding: 0;
  margin: 0;
}

.forecast-row {
  display: flex;
  flex-direction: column;
  align-items: start;
  justify-content: flex-start;
  gap: 0.5rem;
  padding: 0.5rem 0.6rem;
  border-radius: var(--radius-md);
}

.forecast-row--today {
  background: rgba(255, 255, 255, 0.07);
}

.forecast-row__label {
  font-size: var(--text-base);
  color: var(--white-trans-60);
  white-space: nowrap;
}

.forecast-row__temps {
  display: flex;
  gap: 0.4rem;
  font-size: var(--text-lg);
}

.forecast-row__high {
  color: var(--white-trans-90);
  font-weight: 500;
}

.forecast-row__low {
  color: var(--white-trans-40);
}

.forecast-row__pop {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: var(--text-sm);
  color: rgba(147, 197, 253, 0.8);
}

.forecast-row__pop--none {
  visibility: hidden;
}

.skeleton--current {
  height: 90px;
  border-radius: var(--radius-sm);
  background: var(--white-trans-10);
  animation: pulse 1.5s ease-in-out infinite;
}

.skeleton--day {
  height: 24px;
  border-radius: var(--radius-sm);
  background: var(--white-trans-10);
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}
</style>
