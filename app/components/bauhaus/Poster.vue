<script setup lang="ts">
import type { ThemePartProps } from '~/utils/themeParts'

// Bauhaus's weekday column: one poster, edge to edge, split into blocks by
// heavy rules. The header row, then the date beside the summary, a week of
// weather shapes, and the news. docs/themes.md#bauhaus.
defineProps<ThemePartProps>()

const { weekday, formattedDate } = useDateTime()
const { upcoming } = useForecast()

// "December 22nd, 2026"
const month = computed(() => formattedDate.value.split(' ')[0])
const day = computed(() => Number.parseInt(formattedDate.value.split(' ')[1] ?? ''))
</script>

<template>
  <BauhausHeader :layout="layout" />
  <div class="poster-day">
    <p class="poster-day__date">
      {{ weekday }}<br>{{ month }}
      <span class="poster-day__number">{{ day }}</span>
    </p>
    <LatestUpdates />
  </div>
  <ul v-if="upcoming.length" class="poster-week">
    <li v-for="entry in upcoming.slice(0, 5)" :key="entry.key" class="poster-week__day">
      <BauhausShape class="poster-week__shape" :condition="entry.condition" :pod="entry.pod" />
      {{ entry.label }}
      <span class="poster-week__high">{{ entry.high }}</span>
    </li>
  </ul>
  <News />
</template>

<style scoped>
.poster-day {
  display: grid;
  flex-shrink: 0;
  grid-template-columns: 11.75rem minmax(0, 1fr);
  min-height: 15rem;
  border-bottom: var(--rule-width) solid var(--rule);
}

.poster-day__date {
  display: flex;
  flex-direction: column;
  padding: 0.9rem 1.1rem 1.4rem;
  border-right: var(--rule-width) solid var(--rule);
  background: var(--poster-blue);
  font-size: var(--text-2xl);
  font-weight: 600;
  line-height: 1.1;
  text-transform: lowercase;
  color: var(--inverse);
}

.poster-day__number {
  margin: auto 0 0 -0.05em;
  font-size: 8.4rem;
  font-weight: 700;
  line-height: 0.72;
  letter-spacing: -0.07em;
}

.poster-day :deep(.overview-pane_group) {
  gap: 0.75rem;
  justify-content: center;
  padding: 1.25rem 1.75rem;
}

.poster-day :deep(.divider-label) {
  padding: 0;
  border: 0;

  > .iconify,
  > .updates__title {
    display: none;
  }
}

.poster-day :deep(.summary__text) {
  font-size: 2rem;
  font-weight: 500;
  line-height: 1.27;
  letter-spacing: -0.01em;
  color: var(--ink-100);
}

.poster-day :deep(.summary__priority) {
  font-weight: 700;
}

.poster-week {
  display: flex;
  flex-shrink: 0;
  margin: 0;
  padding: 0;
  border-bottom: var(--rule-width) solid var(--rule);
  list-style: none;
}

.poster-week__day {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 0.5rem;
  height: 7rem;
  padding: 0 0.75rem 0 0.6rem;
  font-size: 1.35rem;
  font-weight: 600;
  text-transform: lowercase;
  color: var(--ink-100);

  & + & {
    border-left: var(--rule-width) solid var(--rule);
  }
}

.poster-week__shape {
  flex-shrink: 0;
  width: 3.6rem;
}

.poster-week__high {
  margin-left: auto;
  font-size: 2.5rem;
  font-weight: 700;
  letter-spacing: -0.04em;
}

@container (width < 56rem) {
  .poster-week__day {
    flex-direction: column;
    justify-content: center;
    gap: 0;
    height: 9rem;
    padding: 0;
  }

  .poster-week__high {
    margin: 0;
    font-size: 2rem;
    line-height: 1.1;
  }
}

@container (width < 42rem) {
  .poster-day {
    grid-template-columns: minmax(0, 1fr);
  }

  .poster-day__date {
    padding: 0.8rem 1rem;
    border: solid var(--rule);
    border-width: 0 0 var(--rule-width);
    position: relative;
  }

  .poster-day__number {
    position: absolute;
    right: 1rem;
    bottom: 0.9rem;
    font-size: 4.2rem;
  }

  .poster-day :deep(.overview-pane_group) {
    padding: 1.25rem 1rem;
  }

  .poster-day :deep(.summary__text) {
    font-size: 1.5rem;
  }

  .poster-week__shape {
    width: 2.75rem;
  }
}
</style>
