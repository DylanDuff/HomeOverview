<script setup lang="ts">
// Weekend day: the day outside, from the 3-hourly forecast, with one line
// that says what it means (rain coming, how warm it gets).
const { data } = storeToRefs(useWeatherStore())
const { current } = useForecast()
const { now } = useDateTime()

const SLOTS = 6
// The slot under way, then the next ones
const slots = computed(() => {
  const list = data.value?.list ?? []
  const from = list.findIndex(entry => (entry.dt + 3 * 3600) * 1000 > now.value)
  return from < 0 ? [] : list.slice(from, from + SLOTS)
})

const RAIN_LIKELY = 0.5
const headline = computed(() => {
  if (!slots.value.length) return ''
  const rain = slots.value.find(entry => entry.pop >= RAIN_LIKELY)
  const high = Math.round(Math.max(...slots.value.map(entry => entry.main.temp)))
  const description = current.value?.weather[0]?.description ?? slots.value[0]!.weather[0]!.description
  if (rain === slots.value[0]) return `Wet for now, up to ${high}°.`
  if (rain) return `${description}, then rain likely from ${shortTime(new Date(rain.dt * 1000))}.`
  return `${description}, up to ${high}°.`
})
</script>

<template>
  <LeadCard v-if="slots.length" label="The day outside" icon="sun-2">
    <p class="weather__headline">{{ headline }}</p>
    <ol class="weather__slots">
      <li v-for="(entry, index) in slots" :key="entry.dt" class="weather__slot" :class="{ 'weather__slot--now': index === 0 }">
        <span class="weather__time">{{ index === 0 ? 'Now' : shortTime(new Date(entry.dt * 1000)) }}</span>
        <WeatherIcon :condition="entry.weather[0]!" :pod="entry.sys.pod" :size="28" />
        <span class="weather__temp">{{ Math.round(entry.main.temp) }}°</span>
        <span class="weather__pop" :class="{ 'weather__pop--none': entry.pop < 0.1 }">
          <AppIcon name="waterdrop" weather :size="12" />{{ Math.round(entry.pop * 100) }}%
        </span>
      </li>
    </ol>
  </LeadCard>
</template>

<style scoped>
.weather__headline {
  font-size: var(--text-2xl);
  line-height: 1.2;

  &::first-letter {
    text-transform: uppercase;
  }
}

.weather__slots {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 0.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.weather__slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.45rem;
  padding: 0.75rem 0;
  border-radius: var(--radius-xl);
  color: var(--ink-80);
}

.weather__slot--now {
  background: var(--ink-10);
}

.weather__time {
  font-size: var(--text-sm);
}

.weather__temp {
  font-size: var(--text-xl);
  font-weight: 500;
  color: var(--ink-100);
}

.weather__pop {
  display: inline-flex;
  align-items: center;
  gap: 0.15rem;
  font-size: var(--text-xs);
  color: var(--rain);
}

.weather__pop--none {
  visibility: hidden;
}
</style>
