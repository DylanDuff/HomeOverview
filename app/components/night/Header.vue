<script setup lang="ts">
import type { ThemePartProps } from '~/utils/themeParts'

// The Night theme's header: the dial, and the coming days in one line. Both
// are placed straight into the column's grid (night.css), so the layout's
// own sections sit beside the dial. docs/themes.md#night.
defineProps<ThemePartProps>()

const { current, upcoming } = useForecast()
</script>

<template>
  <header class="night-header">
    <NightDial class="night-header__dial" :layout="layout" />
    <ul v-if="current" class="night-header__week">
      <li class="night-header__now">{{ Math.round(current.main.temp) }}° {{ current.weather[0]!.description }}</li>
      <li v-for="day in upcoming.slice(0, 5)" :key="day.key" class="night-header__day">
        <span class="night-header__label">{{ day.label }}</span>
        <WeatherIcon :condition="day.condition" :pod="day.pod" :size="22" />
        {{ day.high }}°
      </li>
    </ul>
  </header>
</template>

<style scoped>
.night-header {
  display: contents;
}

.night-header__week {
  display: flex;
  grid-column: 1 / -1;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 1rem;
  margin: 0;
  padding: 1rem 0;
  border: solid var(--ink-10);
  border-width: 1px 0;
  list-style: none;
  font-size: 1.2rem;
  color: var(--ink-80);
}

.night-header__now {
  font-size: 1.35rem;
  color: var(--ink-100);
}

.night-header__day {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.night-header__label {
  color: var(--ink-60);
}

/* Phones: now on its own line, the days as columns under it */
@container (width < 42rem) {
  .night-header__week {
    flex-wrap: wrap;
  }

  .night-header__now {
    width: 100%;
  }

  .night-header__day {
    flex-direction: column;
    gap: 0.2rem;
  }
}
</style>
