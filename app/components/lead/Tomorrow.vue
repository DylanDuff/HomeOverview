<script setup lang="ts">
// Weekday evening: what tomorrow starts with, its weather, and the
// reminders due by then, so the evening ends with tomorrow sorted.
const { timed, allDay } = useDayEvents(1)
const tomorrowWeather = useForecastDay(1)
const { lists } = storeToRefs(useTodosStore())
const { now } = useDateTime()

const first = computed(() => timed.value[0] ?? null)
const later = computed(() => [...allDay.value, ...timed.value.slice(1)].slice(0, 3))

const weather = computed(() => {
  const day = tomorrowWeather.value
  if (!day) return null
  const rain = day.pop >= 30 ? `, ${day.pop}% chance of rain` : ''
  return { day, text: `${day.high}°, ${day.condition.description}${rain}` }
})

// Reminders due today or tomorrow, not done yet
const MAX_REMINDERS = 3
const reminders = computed(() => (lists.value ?? [])
  .flatMap(list => list.items)
  .filter(item => item.status === 'needs_action' && item.due && daysUntil(item.due.slice(0, 10), now.value) <= 1)
  .slice(0, MAX_REMINDERS))

const laterLabel = (event: (typeof later.value)[number]) => event.allDay ? event.title : `${event.title} ${shortTime(new Date(event.start))}`
</script>

<template>
  <LeadCard class="tomorrow" label="Tomorrow" icon="calendar">
    <p v-if="first" class="tomorrow__first">
      <span class="tomorrow__time">{{ shortTime(new Date(first.start)) }}</span>
      {{ first.title }}
    </p>
    <p v-else class="tomorrow__first">Nothing booked</p>

    <p v-if="weather" class="tomorrow__weather">
      <AppIcon :name="conditionIcon(weather.day.condition, 'd')" :size="24" />
      {{ weather.text }}
    </p>

    <ul v-if="reminders.length || later.length" class="tomorrow__rest">
      <li v-for="item in reminders" :key="item.uid" class="tomorrow__reminder">
        <AppIcon name="record" :size="14" />{{ item.summary }}
      </li>
      <li v-if="later.length" class="tomorrow__later">{{ later.map(laterLabel).join(' · ') }}</li>
    </ul>
  </LeadCard>
</template>

<style scoped>
.tomorrow__first {
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
  font-size: var(--text-2xl);
  line-height: 1.1;
}

.tomorrow__time {
  font-size: var(--text-5xl);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.tomorrow__weather {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: var(--text-lg);
  color: var(--ink-90);

  &::first-letter {
    text-transform: uppercase;
  }
}

.tomorrow__rest {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin: 0;
  padding: 0.75rem 0 0;
  border-top: var(--rule-width) solid var(--rule);
  list-style: none;
  font-size: var(--text-base);
}

.tomorrow__reminder {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.tomorrow__later {
  color: var(--ink-70);
}
</style>
