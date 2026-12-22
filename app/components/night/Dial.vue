<script setup lang="ts">
import type { ThemePartProps } from '~/utils/themeParts'

// The Night theme's clock: a luminous dial with today's events as arcs on
// its rim, over the hours they take up. Only the next twelve hours, so an
// arc always means the coming pass of the hour hand. Long press dims, long
// press on the date window picks a layout. docs/themes.md#night.
defineProps<ThemePartProps>()

const HALF_DAY_MS = 12 * 60 * 60 * 1000
const CENTRE = 260
const RIM = 243

const { now, hour, weekday, formattedDate, formattedTime } = useDateTime()
const { events } = storeToRefs(useCalendarStore())
const { timePress, pickPress, picking } = useHeaderPress()

const hourAngle = computed(() => (hour.value % 12) * 30)
const minuteAngle = computed(() => (hour.value % 1) * 360)
const date = computed(() => `${weekday.value.slice(0, 3)} ${Number.parseInt(formattedDate.value.split(' ')[1] ?? '')}`)

const ticks = Array.from({ length: 60 }, (_, minute) => ({ angle: minute * 6, major: minute % 5 === 0 }))
const numerals = Array.from({ length: 12 }, (_, index) => ({ label: index + 1, ...pointAt((index + 1) * 30, 176) }))

function pointAt(angle: number, radius: number) {
  const radians = (angle - 90) * Math.PI / 180
  return { x: CENTRE + radius * Math.cos(radians), y: CENTRE + radius * Math.sin(radians) }
}

// Where a moment sits on the dial, in the browser's time zone
function angleOf(ms: number) {
  const at = new Date(ms)
  return (at.getHours() % 12) * 30 + at.getMinutes() / 2
}

// The server may be in another time zone, so the arcs wait for the client
const mounted = ref(false)
onMounted(() => { mounted.value = true })

const arcs = computed(() => {
  if (!mounted.value) return []
  const until = now.value + HALF_DAY_MS
  return (events.value ?? [])
    .filter(event => !event.allDay && eventEnd(event) > now.value && eventStart(event) < until)
    .map((event) => {
      const start = Math.max(eventStart(event), now.value)
      const span = (Math.min(eventEnd(event), until) - start) / HALF_DAY_MS * 360
      const from = pointAt(angleOf(start), RIM)
      // Shy of a full turn, which SVG draws as nothing
      const to = pointAt(angleOf(start) + Math.min(359, Math.max(3, span)), RIM)
      return { id: event.uid, start, path: `M${from.x} ${from.y}A${RIM} ${RIM} 0 ${span > 180 ? 1 : 0} 1 ${to.x} ${to.y}` }
    })
    .sort((a, b) => a.start - b.start)
})
</script>

<template>
  <div class="night-dial">
    <svg class="night-dial__face" viewBox="0 0 520 520" role="img" :aria-label="formattedTime" v-on="timePress">
      <circle class="night-dial__plate" cx="260" cy="260" r="250" />
      <path
        v-for="tick in ticks"
        :key="tick.angle"
        class="night-dial__tick"
        :class="{ 'night-dial__tick--major': tick.major }"
        :d="`M260 34v${tick.major ? 16 : 8}`"
        :transform="`rotate(${tick.angle} 260 260)`"
      />
      <text v-for="numeral in numerals" :key="numeral.label" class="night-dial__numeral" :x="numeral.x" :y="numeral.y + 17">{{ numeral.label }}</text>
      <path v-for="(arc, index) in arcs" :key="arc.id" class="night-dial__event" :class="{ 'night-dial__event--next': index === 0 }" :d="arc.path" />
      <g :transform="`rotate(${minuteAngle} 260 260)`">
        <path class="night-dial__hand" d="M256 290V72l4-10 4 10v218z" />
        <path class="night-dial__glow" d="M257.5 200V84h5v116z" />
      </g>
      <g :transform="`rotate(${hourAngle} 260 260)`">
        <path class="night-dial__hand" d="M253 286V138l7-14 7 14v148z" />
        <path class="night-dial__glow" d="M256.5 220v-76h7v76z" />
      </g>
      <circle class="night-dial__hand" cx="260" cy="260" r="11" />
      <circle class="night-dial__pin" cx="260" cy="260" r="4" />
    </svg>
    <span class="night-dial__date" v-on="pickPress">{{ date }}</span>
    <LayoutPicker v-model:open="picking" />
  </div>
</template>

<style scoped>
.night-dial {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  container-type: inline-size;
  font-family: var(--font-display);
}

.night-dial__face {
  display: block;
  width: 100%;
  height: 100%;
}

.night-dial__plate {
  fill: var(--surface);
  stroke: var(--ink-10);
  stroke-width: 1.5;
}

.night-dial__tick {
  stroke: var(--ink-30);
  stroke-width: 1.5;
}

.night-dial__tick--major {
  stroke: var(--ink-60);
  stroke-width: 3;
}

.night-dial__numeral {
  fill: var(--lume);
  font-size: 50px;
  text-anchor: middle;
}

.night-dial__event {
  fill: none;
  stroke: var(--accent);
  stroke-width: 9;
  opacity: 0.5;
}

.night-dial__event--next {
  opacity: 1;
}

.night-dial__hand {
  fill: var(--ink-80);
}

.night-dial__glow {
  fill: var(--lume-bright);
}

.night-dial__pin {
  fill: var(--surface);
}

/* Between the centre and the 6 */
.night-dial__date {
  position: absolute;
  top: 70.5%;
  left: 50%;
  padding: 0.05em 0.9em;
  transform: translate(-50%, -50%);
  border: 1px solid var(--ink-30);
  border-radius: var(--radius-sm);
  background: var(--page-bg);
  font-size: 4.2cqw;
  white-space: nowrap;
  color: var(--ink-90);
}
</style>
