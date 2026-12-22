<script setup lang="ts">
import type { ThemePartProps } from '~/utils/themeParts'

// The Ink theme's header: a newspaper's folio line and masthead, with the
// time and the weather in the boxes ("ears") either side of the greeting.
// docs/themes.md#ink.
const props = defineProps<ThemePartProps>()

const { hour, clock, weekday, formattedDate } = useDateTime()
const { greeting, dayLine } = useGreeting(() => props.layout)
const { timePress, pickPress, picking } = useHeaderPress()
const { current, today } = useForecast()
const { data: weather } = storeToRefs(useWeatherStore())

const partOfDay = computed(() => {
  if (hour.value < 12) return 'in the morning'
  if (hour.value < 17) return 'in the afternoon'
  return hour.value < 21 ? 'in the evening' : 'at night'
})

const sun = computed(() => {
  if (!weather.value) return ''
  const { sunrise, sunset } = weather.value.city
  return `Sun up ${shortTime(new Date(sunrise * 1000))}, down ${shortTime(new Date(sunset * 1000))}`
})
</script>

<template>
  <header class="ink-header">
    <div class="ink-header__folio">
      <span>{{ weekday }}, {{ formattedDate }}</span>
      <span>{{ dayLine.replace(/\.$/, '') }}</span>
      <span class="ink-header__sun">{{ sun }}</span>
    </div>
    <div class="ink-header__masthead">
      <div class="ink-header__ear" v-on="timePress">
        <span class="ink-header__figure">{{ clock }}</span>
        {{ partOfDay }}
      </div>
      <h1 class="ink-header__title" v-on="pickPress">{{ greeting }}, Dylan</h1>
      <div class="ink-header__ear">
        <template v-if="current">
          <span class="ink-header__figure">{{ Math.round(current.main.temp) }}°</span>
          {{ today ? `top of ${today.high}°` : current.weather[0]!.description }}
        </template>
      </div>
    </div>
    <LayoutPicker v-model:open="picking" />
  </header>
</template>

<style scoped>
.ink-header {
  color: var(--ink-100);
}

.ink-header__folio {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0 1rem;
  padding: 0 var(--chevron-space) 0.45rem 0;
  border-bottom: 1px solid var(--ink-100);
  font-size: var(--text-sm);
}

/* Two rules under the masthead */
.ink-header__masthead {
  display: grid;
  grid-template-columns: 8.5rem minmax(0, 1fr) 8.5rem;
  align-items: center;
  gap: 1rem;
  padding: 0.85rem 0 1rem;
  border-bottom: 6px double var(--ink-100);
}

.ink-header__title {
  margin: 0;
  font-family: var(--font-display);
  /* The longest greeting is just under 10em; the ears and gaps take 19.5rem */
  font-size: clamp(2rem, calc((100cqw - 19.5rem) / 9.9), 5.25rem);
  font-weight: 500;
  line-height: 1;
  letter-spacing: -0.03em;
  text-align: center;
  white-space: nowrap;
  color: var(--ink-100);
}

.ink-header__ear {
  padding: 0.5rem 0.25rem 0.35rem;
  border: 1px solid var(--ink-100);
  font-size: var(--text-xs);
  line-height: 1.2;
  text-align: center;
}

.ink-header__figure {
  display: block;
  font-size: 2.1rem;
  line-height: 1;
  letter-spacing: -0.02em;
}

/* Phones: the title takes its own line over the two ears */
@container (width < 42rem) {
  .ink-header__sun {
    display: none;
  }

  .ink-header__masthead {
    grid-template-columns: 1fr 1fr;
    gap: 0.75rem;
  }

  .ink-header__title {
    grid-column: 1 / -1;
    order: -1;
    font-size: clamp(2rem, 10.5cqw, 3.5rem);
  }
}
</style>
