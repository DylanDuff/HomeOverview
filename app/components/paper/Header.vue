<script setup lang="ts">
import type { ThemePartProps } from '~/utils/themeParts'

// The Paper theme's header: the time and greeting over a cut-paper
// landscape (PaperScene), which the page's first cards sit on.
// docs/themes.md#paper.
const props = defineProps<ThemePartProps>()

const { clock, meridiem, weekday, formattedDate } = useDateTime()
const { greeting, dayLine } = useGreeting(() => props.layout)
const { timePress, pickPress, picking } = useHeaderPress()
const { current } = useForecast()
const daylight = useDaylight()

// The weekday desk has the date on its calendar and the next event on a
// note, so its line is about the weather
const line = computed(() => {
  if (props.layout !== 'weekday') return dayLine.value
  return current.value ? `${Math.round(current.value.main.temp)}° and ${current.value.weather[0]!.description}.` : ''
})
</script>

<template>
  <header class="paper-header" :class="{ 'paper-header--night': daylight === 'night' }">
    <PaperScene />
    <h1 class="paper-header__clock" v-on="timePress">{{ clock }}<span class="paper-header__meridiem">{{ meridiem }}</span></h1>
    <p v-if="layout !== 'weekday'" class="paper-header__line">{{ weekday }}, {{ formattedDate.split(',')[0] }}</p>
    <p class="paper-header__line" v-on="pickPress">{{ greeting }}, Dylan. {{ line }}</p>
    <LayoutPicker v-model:open="picking" />
  </header>
</template>

<style scoped>
.paper-header {
  --on-scene: rgb(23, 50, 58);
  flex-shrink: 0;
  color: var(--on-scene);
}

.paper-header--night {
  --on-scene: rgb(250, 243, 226);
}

.paper-header__clock {
  font-size: 6.5rem;
  font-weight: 800;
  line-height: 0.9;
  letter-spacing: -0.05em;
  color: inherit;
}

.paper-header__meridiem {
  margin-left: 0.4rem;
  font-size: 2rem;
  letter-spacing: -0.02em;
}

.paper-header__line {
  margin-top: 0.5rem;
  font-size: 1.5rem;
  font-weight: 600;
  line-height: 1.2;
}

@container (width < 42rem) {
  .paper-header__clock {
    font-size: 5rem;
  }

  .paper-header__line {
    font-size: var(--text-lg);
  }
}
</style>
