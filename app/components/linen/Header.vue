<script setup lang="ts">
import type { ThemePartProps } from '~/utils/themeParts'

// The Linen theme's header: the greeting, the coming days, and the weather
// now in an embroidery hoop. Weekdays lead with it at full size; the other
// layouts get a smaller one without the days. docs/themes.md#linen.
const props = defineProps<ThemePartProps>()

const { formattedTime, formattedDate } = useDateTime()
const { greeting, counts, dayLine } = useGreeting(() => props.layout)
const { timePress, pickPress, picking } = useHeaderPress()
const { upcoming } = useForecast()

const full = computed(() => props.layout === 'weekday')
</script>

<template>
  <header class="linen-header" :class="{ 'linen-header--full': full }">
    <div class="linen-header__text">
      <p class="linen-header__time" v-on="timePress">{{ formattedTime }}, {{ formattedDate }}</p>
      <h1 class="linen-header__greeting" v-on="pickPress">
        {{ greeting }}, Dylan.
        <em class="linen-header__line">{{ full ? (counts ? `${counts}.` : '') : dayLine }}</em>
      </h1>
    </div>
    <ul v-if="full" class="linen-header__days">
      <li v-for="day in upcoming.slice(0, 5)" :key="day.key" class="linen-header__day">
        <span class="linen-header__label">{{ day.label }}</span>
        <WeatherIcon :condition="day.condition" :pod="day.pod" :size="26" />
        <strong>{{ day.high }}°</strong>
        <span class="linen-header__low">{{ day.low }}°</span>
      </li>
    </ul>
    <LinenHoop class="linen-header__hoop" />
    <LayoutPicker v-model:open="picking" />
  </header>
</template>

<style scoped>
.linen-header {
  display: grid;
  flex-shrink: 0;
  grid-template-columns: minmax(0, 1fr) 11rem;
  align-items: center;
  gap: 0 1.5rem;
}

.linen-header--full {
  grid-template-columns: minmax(0, 1fr) 17.5rem;
  grid-template-rows: auto auto;
}

.linen-header__hoop {
  grid-column: 2;
  grid-row: 1 / -1;
}

.linen-header__time {
  font-size: 1.3rem;
}

.linen-header__greeting {
  margin-top: 0.4rem;
  font-family: var(--font-display);
  font-size: clamp(2.2rem, 6.4cqw, 3.75rem);
  font-weight: 500;
  line-height: 1.08;
  color: var(--ink-100);
}

.linen-header__line {
  display: block;
  color: var(--ink-80);
}

.linen-header:not(.linen-header--full) .linen-header__greeting {
  font-size: clamp(2.1rem, 5cqw, 3rem);
}

.linen-header__days {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  margin: 0;
  padding: 0;
  list-style: none;
}

.linen-header__day {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 0.4rem;
  font-size: 1.1rem;

  strong {
    font-weight: 600;
    color: var(--ink-100);
  }
}

.linen-header__label {
  flex-basis: 100%;
}

.linen-header__low {
  display: none;
}

/* Phones: greeting across the top, the days listed beside the hoop */
@container (width < 42rem) {
  .linen-header,
  .linen-header--full {
    grid-template-columns: minmax(0, 1fr) 6.5rem;
    gap: 1rem;
  }

  .linen-header--full {
    grid-template-columns: minmax(0, 1fr) 11.5rem;
  }

  .linen-header--full .linen-header__text {
    grid-column: 1 / -1;
    padding-right: var(--chevron-space);
  }

  .linen-header--full .linen-header__hoop {
    grid-row: 2;
  }

  .linen-header:not(.linen-header--full) .linen-header__hoop {
    margin-top: var(--chevron-space);
  }

  .linen-header__time {
    font-size: var(--text-base);
  }

  .linen-header__days {
    grid-template-columns: minmax(0, 1fr);
    gap: 0.35rem;
  }

  .linen-header__day {
    flex-wrap: nowrap;
    font-size: var(--text-base);
  }

  .linen-header__label {
    flex: 0 0 2.4rem;
  }

  .linen-header__low {
    display: inline;
  }
}
</style>
