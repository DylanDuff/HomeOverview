<script setup lang="ts">
import type { SolarIconName } from '~/utils/solarIcons'

// The advent calendar: 24 doors in a fixed jumble. Days gone are open with
// something behind them, today's is lit and shows what's next on the
// calendar, and the rest are shut. All shut before December, all open from
// Christmas Day.
const ORDER = [7, 19, 2, 24, 11, 5, 14, 1, 22, 9, 17, 3, 21, 12, 6, 23, 4, 15, 10, 18, 8, 13, 20, 16]
const BEHIND: SolarIconName[] = ['star', 'snowflake', 'gift', 'bell', 'moon-stars', 'cup-hot']

const { now } = useDateTime()
const { next } = useDayEvents(0)

const today = computed(() => adventDay(new Date(now.value)))

function stateOf(day: number) {
  if (day === today.value) return 'today'
  return day < today.value ? 'open' : 'shut'
}
</script>

<template>
  <ol class="advent" aria-label="Advent calendar">
    <ChristmasDoor v-for="day in ORDER" :key="day" :class="`advent__door--${day % 3}`" :day="day" :state="stateOf(day)">
      <template v-if="stateOf(day) !== 'shut'" #default>
        <AppIcon v-if="day < today" :name="BEHIND[day % BEHIND.length]!" :size="26" bold />
        <template v-else>
          <strong class="advent__when">{{ next ? shortTime(new Date(next.start)).slice(0, -2) : 'Today' }}</strong>
          <span class="advent__what">{{ next?.title ?? 'All clear' }}</span>
        </template>
      </template>
    </ChristmasDoor>
  </ol>
</template>

<style scoped>
.advent {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  grid-auto-rows: minmax(5rem, 1fr);
  gap: 7px;
  margin: 0;
  padding: 12px;
  border: 2px solid var(--gold);
  border-radius: 10px;
  background: var(--box);
  list-style: none;
}

.advent__door--1 {
  --door: var(--old-gold);
}

.advent__door--2 {
  --door: var(--pine);
}

.advent__when {
  margin-top: 0.75rem;
  font-family: var(--font-display);
  font-size: 1.4rem;
  font-variant-numeric: lining-nums;
  line-height: 1;
}

.advent__what {
  max-width: 100%;
  overflow: hidden;
  padding: 0 0.25rem;
  font-size: 0.9375rem;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@container (width < 42rem) {
  .advent {
    grid-auto-rows: 3.6rem;
    gap: 5px;
    padding: 8px;
  }

  .advent__when {
    font-size: 1.05rem;
  }

  .advent__what {
    font-size: 0.75rem;
  }
}
</style>
