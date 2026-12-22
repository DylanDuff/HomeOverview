<script setup lang="ts">
import type { ThemePartProps } from '~/utils/themeParts'

// Christmas's weekday column: the countdown beside an advent calendar, the
// summary as a letter under them, then the news. docs/themes.md#christmas.
const props = defineProps<ThemePartProps>()

const { weekday, formattedDate, formattedTime } = useDateTime()
const { greeting } = useGreeting(() => props.layout)
const { timePress, pickPress, picking } = useHeaderPress()
const { current, today, upcoming } = useForecast()
</script>

<template>
  <div class="christmas-morning">
    <header class="christmas-morning__count">
      <p class="christmas-morning__time" v-on="timePress">{{ weekday }}, {{ formattedDate.split(',')[0] }}, {{ formattedTime }}</p>
      <ChristmasCountdown class="christmas-morning__sleeps" />
      <p v-if="current">
        {{ Math.round(current.main.temp) }}° and {{ current.weather[0]!.description }}<template v-if="today">, top of {{ today.high }}°</template>
      </p>
      <ul class="christmas-morning__days">
        <li v-for="day in upcoming.slice(0, 4)" :key="day.key" class="christmas-morning__day">
          {{ day.label }}
          <AppIcon :name="conditionIcon(day.condition, day.pod)" :size="22" />
          <strong>{{ day.high }}°</strong>
        </li>
      </ul>
    </header>
    <ChristmasCalendar />
  </div>
  <section class="christmas-letter christmas-paper">
    <h1 class="christmas-letter__greeting" v-on="pickPress">{{ greeting }}, Dylan</h1>
    <LatestUpdates />
  </section>
  <News />
  <LayoutPicker v-model:open="picking" />
</template>

<style scoped>
.christmas-morning {
  display: grid;
  flex-shrink: 0;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: 1.25rem;
}

.christmas-morning__count {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  font-size: var(--text-xl);
  color: var(--ink-100);
}

.christmas-morning__time {
  padding-right: var(--chevron-space);
  color: var(--ink-80);
}

.christmas-morning__sleeps {
  --countdown-figure: min(14.5rem, 24cqw);
  margin: auto 0;
  font-size: min(2.35rem, 4cqw);
  gap: 0.75rem;

  :deep(.christmas-countdown__words) {
    padding-bottom: 0.15em;
  }
}

.christmas-morning__days {
  display: flex;
  gap: 1.1rem;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: var(--text-base);
}

.christmas-morning__day {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
}

/* An airmail letter */
.christmas-letter {
  position: relative;
  flex-shrink: 0;
  padding: 1.1rem 1.75rem 1.25rem;
  border: 7px solid;
  border-image: repeating-linear-gradient(-45deg, var(--cranberry-bright) 0 12px, var(--paper) 12px 22px, var(--pine-bright) 22px 34px, var(--paper) 34px 44px) 7;
  background: var(--paper);
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.35);
}

.christmas-letter__greeting {
  margin-bottom: 0.4rem;
  font-family: var(--font-display);
  font-size: 1.9rem;
  font-style: italic;
  font-weight: 600;
  line-height: 1.1;
  color: var(--ink-100);
}

.christmas-letter :deep(.divider-label) {
  position: absolute;
  top: 1.2rem;
  right: 1.75rem;
  width: auto;
  padding: 0;
  border: 0;
  text-transform: none;
  letter-spacing: 0;
  color: var(--ink-60);

  > .iconify,
  > .updates__title {
    display: none;
  }
}

.christmas-letter :deep(.summary__text) {
  font-size: 1.45rem;
  line-height: 1.42;
}

.christmas-letter :deep(.summary__priority) {
  font-weight: 700;
}

@container (width < 42rem) {
  .christmas-morning {
    grid-template-columns: minmax(0, 1fr);
  }

  .christmas-morning__sleeps {
    --countdown-figure: 9rem;
    margin: 0.5rem 0;
    font-size: 2rem;
  }

  .christmas-letter {
    padding: 0.9rem 1rem 1rem;
  }

  .christmas-letter :deep(.divider-label) {
    position: static;
  }

  .christmas-letter :deep(.summary__text) {
    font-size: var(--text-xl);
  }
}
</style>
