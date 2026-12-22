<script setup lang="ts">
// The HUD theme's day tape, rendered by app.vue only while that theme is
// on: midnight to midnight across the top edge, with the hours gone filled
// in red, daylight marked, today's events as blocks and a marker at now.
// Opaque and above the page's own scrolling, so content slides under it,
// but below the side panel. Nothing animates. docs/themes.md.
const HOURS_LABELLED = [3, 6, 9, 12, 15, 18, 21]

const { now, hour } = useDateTime()
const { data: weather } = storeToRefs(useWeatherStore())
const { events } = storeToRefs(useCalendarStore())

// Positions depend on the local time zone, which the server may not share,
// and Vue keeps a mismatched style after hydration. So the marks wait for
// the client.
const mounted = ref(false)
onMounted(() => { mounted.value = true })

const percent = (hours: number) => `${(hours / 24) * 100}%`

const daylight = computed(() => {
  if (!mounted.value || !weather.value) return null
  const sunrise = localHourOf(weather.value.city.sunrise)
  const sunset = localHourOf(weather.value.city.sunset)
  return { left: percent(sunrise), width: percent(sunset - sunrise) }
})

// Today's timed events, cut to today where they run over midnight
const blocks = computed(() => {
  if (!mounted.value) return []
  const midnight = new Date(now.value).setHours(0, 0, 0, 0)
  const hourOf = (ms: number) => Math.min(24, Math.max(0, (ms - midnight) / 3_600_000))
  return (events.value ?? [])
    .filter(event => !event.allDay)
    .map(event => ({ id: event.uid, start: hourOf(eventStart(event)), end: hourOf(eventEnd(event)) }))
    .filter(block => block.end > block.start)
    .map(block => ({ id: block.id, left: percent(block.start), width: percent(block.end - block.start) }))
})
</script>

<template>
  <div class="day-tape" aria-hidden="true">
    <div v-if="daylight" class="day-tape__daylight" :style="daylight" />
    <span v-for="label in HOURS_LABELLED" :key="label" class="day-tape__hour" :style="{ left: percent(label) }">
      {{ String(label).padStart(2, '0') }}
    </span>
    <div v-for="block in blocks" :key="block.id" class="day-tape__event" :style="{ left: block.left, width: block.width }" />
    <template v-if="mounted">
      <div class="day-tape__elapsed" :style="{ width: percent(hour) }" />
      <div class="day-tape__now" :style="{ left: percent(hour) }" />
    </template>
  </div>
</template>

<style scoped>
.day-tape {
  position: fixed;
  /* Over the page (which has no layer of its own), under the side panel */
  z-index: 4;
  top: 0;
  left: 0;
  right: 0;
  height: var(--decor-top);
  overflow: hidden;
  /* A tick every hour */
  background:
    repeating-linear-gradient(90deg, var(--hud-red-dim) 0 1px, transparent 1px calc(100% / 24)) 0 100% / 100% 7px no-repeat,
    var(--page-bg);
  border-bottom: 1px solid var(--hud-red-dim);
  color: var(--hud-green);
  font-family: var(--font-body);
  pointer-events: none;
}

.day-tape > * {
  position: absolute;
}

.day-tape__daylight {
  top: 0;
  height: 2px;
  background: var(--hud-green);
}

.day-tape__hour {
  top: 3px;
  padding-left: 5px;
  border-left: 1px solid var(--hud-red);
  font-size: 0.75rem;
  line-height: 0.875rem;
}

.day-tape__event {
  bottom: 4px;
  min-width: 4px;
  height: 5px;
  background: var(--hud-amber);
}

.day-tape__elapsed {
  left: 0;
  bottom: 0;
  height: 2px;
  background: var(--hud-red);
}

.day-tape__now {
  top: 0;
  bottom: 0;
  width: 11px;
  margin-left: -5px;
  background: var(--ink-100);
  clip-path: polygon(0 0, 100% 0, 6px 7px, 6px 100%, 5px 100%, 5px 7px);
}
</style>
