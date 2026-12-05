<script setup lang="ts">
// Compact weather for the header's right side: current conditions with
// today's range, then the next five days.
const { current, today, upcoming } = useForecast()

const UPCOMING_DAYS = 5
const nextDays = computed(() => upcoming.value.slice(0, UPCOMING_DAYS))
</script>

<template>
  <div v-if="current" class="glance">
    <div class="glance__now">
      <AppIcon :name="conditionIcon(current.weather[0]!, current.sys.pod)" :size="48" class="glance__icon" />
      <span class="glance__temp">{{ Math.round(current.main.temp) }}°</span>
      <span class="glance__details">
        <span class="glance__desc">{{ current.weather[0]!.description }}</span>
        <span class="glance__meta">
          <template v-if="today">H {{ today.high }}° L {{ today.low }}°</template>
          <template v-else>Feels {{ Math.round(current.main.feels_like) }}°</template>
          <span v-if="(today?.pop ?? 0) > 0" class="glance__pop">
            <AppIcon name="waterdrop" :size="14" />{{ today!.pop }}%
          </span>
        </span>
      </span>
    </div>

    <ul class="glance__days">
      <li v-for="day in nextDays" :key="day.key" class="glance__day">
        <span class="glance__day-label">{{ day.label }}</span>
        <AppIcon :name="conditionIcon(day.condition, day.pod)" :size="26" class="glance__icon" />
        <span class="glance__day-temps">
          <span class="glance__high">{{ day.high }}°</span>
          <span class="glance__low">{{ day.low }}°</span>
        </span>
        <!-- Always rendered (hidden at 0%) so the days line up -->
        <span class="glance__pop" :class="{ 'glance__pop--none': day.pop === 0 }">
          <AppIcon name="waterdrop" :size="12" />{{ day.pop }}%
        </span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.glance {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 1rem;
}

.glance__now {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.glance__icon {
  flex-shrink: 0;
  color: var(--ink-70);
}

.glance__temp {
  font-size: var(--text-6xl);
  font-weight: 300;
  line-height: 1;
  letter-spacing: -1px;
  color: var(--ink-100);
}

.glance__details {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  margin-left: 0.25rem;
}

.glance__desc {
  font-size: var(--text-lg);
  color: var(--ink-80);
  text-transform: capitalize;
}

.glance__meta {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: var(--text-base);
  color: var(--ink-60);
  font-variant-numeric: tabular-nums;
}

.glance__days {
  display: grid;
  /* As many columns as there are days (the free forecast is often only 4
     full days ahead), so the row stays right-aligned */
  grid-auto-columns: minmax(4.5rem, auto);
  grid-auto-flow: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.glance__day {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  padding: 0 1rem;

  /* Hairline between days */
  & + & {
    border-left: 1px solid var(--ink-10);
  }

  /* Keep the row's right edge in line with the current conditions above */
  &:last-child {
    padding-right: 0;
  }
}

.glance__day-label {
  font-size: var(--text-base);
  color: var(--ink-60);
}

.glance__day-temps {
  display: flex;
  gap: 0.35rem;
  font-size: var(--text-base);
  font-variant-numeric: tabular-nums;
}

.glance__high {
  color: var(--ink-90);
  font-weight: 500;
}

.glance__low {
  color: var(--ink-40);
}

.glance__pop {
  display: flex;
  align-items: center;
  gap: 0.2rem;
  font-size: var(--text-sm);
  color: var(--rain);
}

.glance__pop--none {
  visibility: hidden;
}

/* Narrow column (phones, or resize mode with the panel open): stacked under
   the greeting, so left-aligned, and the days share the full width instead
   of a fixed column each. Matches SummaryHeader's @3xl breakpoint. */
@container (width < 48rem) {
  .glance {
    align-items: stretch;
    gap: 0.75rem;
  }

  .glance__temp {
    font-size: var(--text-4xl);
  }

  .glance__days {
    grid-auto-columns: minmax(0, 1fr);
  }

  .glance__day {
    padding: 0 0.25rem;

    &:first-child {
      padding-left: 0;
    }
  }
}
</style>
