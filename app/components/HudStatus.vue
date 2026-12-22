<script setup lang="ts">
// The HUD theme's row of readouts under the header (DashboardPage, only
// while that theme is on): live facts the rest of the page doesn't show.
// Each cell is a translucent layer, stronger while its thing is on and
// strongest when it needs attention.
interface Readout {
  label: string
  value: string
  state?: 'on' | 'alert'
}

// An event this close strengthens its readout
const SOON_MS = 60 * 60 * 1000
const METRES_PER_SECOND_TO_KMH = 3.6

const { now } = useDateTime()
const { data: weather, current } = storeToRefs(useWeatherStore())
const { events } = storeToRefs(useCalendarStore())
const { lists } = storeToRefs(useTodosStore())
const lightsStore = useLightsStore()
const { lights } = storeToRefs(lightsStore)

const nextEvent = computed(() => (events.value ?? [])
  .filter(event => !event.allDay && eventStart(event) > now.value)
  .reduce<number | null>((soonest, event) => Math.min(soonest ?? Infinity, eventStart(event)), null))

const sun = computed<Readout | null>(() => {
  if (!weather.value) return null
  const { sunrise, sunset } = weather.value.city
  const daytime = now.value >= sunrise * 1000 && now.value < sunset * 1000
  return daytime
    ? { label: 'Sunset', value: shortTime(new Date(sunset * 1000)) }
    : { label: 'Sunrise', value: shortTime(new Date(sunrise * 1000)) }
})

const readouts = computed<Readout[]>(() => {
  const lightsOn = (lights.value ?? []).filter(light => lightsStore.effectiveState(light)).length
  const openItems = (lists.value ?? []).flatMap(list => list.items).filter(item => item.status === 'needs_action').length
  return [
    {
      label: 'Next event',
      value: nextEvent.value ? startsIn(nextEvent.value, now.value) : 'None',
      state: nextEvent.value && nextEvent.value - now.value <= SOON_MS ? 'alert' : undefined,
    },
    { label: 'Lights on', value: `${lightsOn}/${lights.value?.length ?? 0}`, state: lightsOn ? 'on' : undefined },
    { label: 'To do', value: String(openItems) },
    ...(sun.value ? [sun.value] : []),
    ...(current.value
      ? [
          { label: 'Wind', value: `${Math.round(current.value.wind.speed * METRES_PER_SECOND_TO_KMH)}km/h` },
          { label: 'Humidity', value: `${current.value.main.humidity}%` },
        ]
      : []),
  ]
})
</script>

<template>
  <dl class="hud-status">
    <div v-for="readout in readouts" :key="readout.label" class="hud-status__cell" :class="readout.state && `hud-status__cell--${readout.state}`">
      <dt class="hud-status__label">{{ readout.label }}</dt>
      <dd class="hud-status__value">{{ readout.value }}</dd>
    </div>
  </dl>
</template>

<style scoped>
.hud-status {
  display: grid;
  flex-shrink: 0;
  /* The first is wider: "Tomorrow 9:30am" */
  grid-template-columns: 1.6fr;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 0.25rem;
  margin: 0;
}

.hud-status__cell {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
  padding: 0.5rem 0.75rem;
  border-top: 1px solid var(--hud-line);
  background: var(--hud-layer);
}

.hud-status__label {
  font-size: var(--text-xs);
  color: var(--ink-60);
}

.hud-status__value {
  margin: 0;
  overflow: hidden;
  font-family: var(--font-display);
  font-size: var(--text-xl);
  line-height: 1.2;
  color: var(--ink-100);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hud-status__cell--on {
  background: var(--hud-layer-on);
}

.hud-status__cell--alert {
  background: var(--hud-layer-alert);
}

/* The stronger layers need full ink to stay readable */
.hud-status__cell--on .hud-status__label,
.hud-status__cell--alert .hud-status__label {
  color: var(--ink-100);
}

/* Same breakpoint as SummaryHeader (@3xl) */
@container (width < 48rem) {
  .hud-status {
    grid-auto-flow: row;
    grid-template-columns: repeat(2, 1fr);
  }

  .hud-status__cell {
    padding: 0.4rem 0.6rem;
  }

  .hud-status__value {
    font-size: var(--text-base);
  }
}
</style>
