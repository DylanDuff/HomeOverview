<script setup lang="ts">
// Night: a bedside clock in place of the greeting and everything under it.
// The time, one line about tomorrow, and the lights still on. Long press
// the time to dim, like the greeting's time; long press "Good night" to
// pick another layout.
const { formattedTime, formattedDate } = useDateTime()
const { current } = useForecast()
const tomorrowWeather = useForecastDay(1)
const { timed } = useDayEvents(1)
const lightsStore = useLightsStore()
const { lights } = storeToRefs(lightsStore)

const { dim } = useScreenDim()
const timePress = useLongPress({ onTap: () => {}, onLongPress: dim })
const picking = ref(false)
const greetingPress = useLongPress({ onTap: () => {}, onLongPress: () => { picking.value = true } })

const now = computed(() => current.value ? `${Math.round(current.value.main.temp)}°, ${current.value.weather[0]!.description}` : '')
const first = computed(() => timed.value[0] ?? null)
const weather = computed(() => {
  const day = tomorrowWeather.value
  return day ? `${day.high}° and ${day.condition.description}${day.pop >= 30 ? `, ${day.pop}% chance of rain` : ''}.` : ''
})

const lit = computed(() => (lights.value ?? []).filter(light => lightsStore.effectiveState(light)))
const turnOff = () => Promise.all(lit.value.map(light => lightsStore.toggle(light)))
</script>

<template>
  <section class="night" aria-label="Night">
    <p class="night__greeting" v-on="greetingPress">Good night, Dylan.</p>
    <p class="night__time" v-on="timePress">{{ formattedTime }}</p>
    <p class="night__date">{{ [formattedDate, now].filter(Boolean).join(' · ') }}</p>
    <p class="night__tomorrow">
      <template v-if="first">Tomorrow starts with <strong>{{ first.title }}</strong> at {{ shortTime(new Date(first.start)) }}.</template>
      <template v-else>Nothing booked tomorrow.</template>
      {{ weather }}
    </p>
    <LeadButton v-if="lit.length" quiet icon="lightbulb" @click="turnOff">
      {{ lit.length === 1 ? `${lit[0]!.name} is still on` : `${lit.length} lights still on` }} · Turn off
    </LeadButton>
    <LeadUrgentEmails class="night__urgent" />
    <LayoutPicker v-model:open="picking" />
  </section>
</template>

<style scoped>
.night {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  min-height: 100%;
  text-align: center;
  color: var(--ink-100);
}

.night__greeting {
  font-size: var(--text-xl);
  color: var(--ink-70);
}

.night__time {
  font-size: clamp(5rem, 18cqw, 10rem);
  font-weight: 200;
  line-height: 1;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}

.night__date {
  font-size: var(--text-lg);
  color: var(--ink-70);
}

.night__tomorrow {
  max-width: 36rem;
  margin: 1.5rem 0 0.5rem;
  font-size: var(--text-2xl);
  line-height: 1.35;
  color: var(--ink-90);

  strong {
    font-weight: 600;
    color: var(--ink-100);
  }
}

.night .lead-button {
  align-self: center;
}

.night__urgent {
  max-width: 36rem;
  margin-top: 1rem;
  text-align: left;
}
</style>
