<script setup lang="ts">
import type { WeatherCondition } from '~/stores/weather'

// The weather cut out of circles, half circles, bars and triangles.
// Colours are bauhaus.css's --poster-* tokens; --shape-yellow stands in for
// the yellow on a yellow block.
const props = defineProps<{ condition: WeatherCondition, pod: 'd' | 'n' }>()

const kind = computed(() => {
  const id = props.condition.id
  if (id < 300) return 'storm'
  if (id < 600) return 'rain'
  if (id < 700) return 'snow'
  if (id < 800) return 'wind'
  if (id === 800) return props.pod === 'n' ? 'moon' : 'sun'
  return id === 801 ? 'some-cloud' : 'cloud'
})
</script>

<template>
  <svg class="bauhaus-shape" viewBox="0 0 80 80" aria-hidden="true">
    <circle v-if="kind === 'sun'" class="yellow outlined" cx="40" cy="40" r="30" />
    <path v-else-if="kind === 'moon'" class="yellow" d="M44 8a33 33 0 1 0 28 46A28 28 0 0 1 44 8z" />
    <template v-else-if="kind === 'some-cloud'">
      <circle class="yellow outlined" cx="50" cy="31" r="24" />
      <path class="ink" d="M4 66a26 26 0 0 1 52 0z" />
    </template>
    <template v-else-if="kind === 'cloud'">
      <path class="ink" d="M22 62a26 26 0 0 1 52 0z" />
      <path class="blue outlined" d="M6 62a18 18 0 0 1 36 0z" />
    </template>
    <template v-else-if="kind === 'wind'">
      <path class="bars" d="M8 24h64M8 40h46M8 56h58" />
    </template>
    <template v-else>
      <path class="ink" d="M10 40a30 30 0 0 1 60 0z" />
      <path v-if="kind === 'storm'" class="yellow outlined" d="M46 40 24 62h16l-8 16 26-24H42z" />
      <path v-else-if="kind === 'rain'" class="bars" d="M20 47v27M33 47v27M46 47v27M59 47v27" />
      <g v-else class="blue">
        <circle cx="24" cy="54" r="5.5" /><circle cx="40" cy="66" r="5.5" /><circle cx="56" cy="54" r="5.5" />
      </g>
    </template>
  </svg>
</template>

<style scoped>
/* As a WeatherIcon, among text */
.weather-icon {
  flex-shrink: 0;
  width: 1em;
  height: 1em;
}

.yellow {
  fill: var(--shape-yellow, var(--poster-yellow));
}

.blue {
  fill: var(--poster-blue);
}

.ink {
  fill: var(--shape-ink, var(--ink-100));
}

.outlined {
  stroke: var(--shape-ink, var(--ink-100));
  stroke-width: 2.5;
}

.bars {
  fill: none;
  stroke: var(--poster-blue);
  stroke-width: 7;
}
</style>
