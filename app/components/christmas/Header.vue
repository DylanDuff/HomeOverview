<script setup lang="ts">
import type { ThemePartProps } from '~/utils/themeParts'

// The Christmas theme's header in every layout but the weekday one, which
// is the advent calendar (ChristmasMorning): the greeting, with the
// countdown at its right. docs/themes.md#christmas.
const props = defineProps<ThemePartProps>()

const { weekday, formattedDate, formattedTime } = useDateTime()
const { greeting, dayLine } = useGreeting(() => props.layout)
const { timePress, pickPress, picking } = useHeaderPress()
const { current } = useForecast()
</script>

<template>
  <header class="christmas-header">
    <div>
      <p class="christmas-header__time" v-on="timePress">
        {{ weekday }}, {{ formattedDate.split(',')[0] }}, {{ formattedTime }}<template v-if="current">. {{ Math.round(current.main.temp) }}° and {{ current.weather[0]!.description }}.</template>
      </p>
      <h1 class="christmas-header__greeting" v-on="pickPress">{{ greeting }}, Dylan</h1>
      <p class="christmas-header__line">{{ dayLine }}</p>
    </div>
    <ChristmasCountdown />
    <LayoutPicker v-model:open="picking" />
  </header>
</template>

<style scoped>
.christmas-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem 2rem;
  font-size: 1.5rem;
}

.christmas-header__time {
  padding-right: var(--chevron-space);
  font-size: var(--text-xl);
  color: var(--ink-80);
}

.christmas-header__greeting {
  margin: 0.3rem 0 0.4rem;
  font-family: var(--font-display);
  font-size: clamp(2.4rem, 6.2cqw, 4.5rem);
  font-style: italic;
  font-weight: 600;
  line-height: 1.1;
  color: var(--ink-100);
}

.christmas-header__line {
  font-size: var(--text-xl);
  color: var(--ink-80);
}
</style>
