<script setup lang="ts">
import type { ThemePartProps } from '~/utils/themeParts'

// The HUD theme's day tape, its `decor` part (utils/themeParts.ts), only while that theme is
// on: midnight to midnight across the top edge in stacked translucent
// layers: the strip, the hours gone, today's events, and a line at now.
// Opaque and above the page's own scrolling, so content slides under it,
// but below the side panel. Nothing animates. docs/themes.md.
defineProps<ThemePartProps>()

const HOURS_LABELLED = [3, 6, 9, 12, 15, 18, 21]

const { now, hour } = useDateTime()
const { events } = storeToRefs(useCalendarStore())

// Positions depend on the local time zone, which the server may not share,
// and Vue keeps a mismatched style after hydration. So the marks wait for
// the client.
const mounted = ref(false)
onMounted(() => { mounted.value = true })

const percent = (hours: number) => `${(hours / 24) * 100}%`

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
    <template v-if="mounted">
      <div class="day-tape__elapsed" :style="{ width: percent(hour) }" />
      <div v-for="block in blocks" :key="block.id" class="day-tape__event" :style="{ left: block.left, width: block.width }" />
      <div class="day-tape__now" :style="{ left: percent(hour) }" />
    </template>
    <span v-for="label in HOURS_LABELLED" :key="label" class="day-tape__hour" :style="{ left: percent(label) }">
      {{ String(label).padStart(2, '0') }}
    </span>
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
  /* A tick on the hour, along the foot */
  background:
    repeating-linear-gradient(90deg, var(--hud-line) 0 1px, transparent 1px calc(100% / 24)) 0 100% / 100% 4px no-repeat,
    var(--surface);
  border-bottom: 1px solid var(--hud-hairline);
  color: var(--ink-60);
  font-family: var(--font-body);
  pointer-events: none;
}

.day-tape > * {
  position: absolute;
  top: 0;
  bottom: 0;
}

.day-tape__elapsed {
  left: 0;
  background: var(--hud-layer);
}

.day-tape__event {
  min-width: 4px;
  background: var(--hud-layer-on);
}

.day-tape__now {
  width: 2px;
  margin-left: -1px;
  background: rgb(var(--hud-active-rgb));
}

/* Centred on its hour */
.day-tape__hour {
  transform: translateX(-50%);
  font-size: 0.75rem;
  line-height: var(--decor-top);
}
</style>
