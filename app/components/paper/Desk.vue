<script setup lang="ts">
import type { ThemePartProps } from '~/utils/themeParts'

// Paper's weekday column: a desk. A tear-off calendar, the summary on an
// index card and the next event on a sticky note, then the week and the
// news as clippings. docs/themes.md#paper.
defineProps<ThemePartProps>()

const { weekday, formattedDate } = useDateTime()
const { next, countdown } = useNextEvent()
const { upcoming } = useForecast()

const month = computed(() => formattedDate.value.split(' ')[0])
const day = computed(() => Number.parseInt(formattedDate.value.split(' ')[1] ?? ''))
</script>

<template>
  <PaperHeader :layout="layout" />
  <div class="paper-desk">
    <p class="paper-calendar">
      <span class="paper-calendar__month">{{ month }}</span>
      <span class="paper-calendar__day">{{ day }}</span>
      <span class="paper-calendar__weekday">{{ weekday }}</span>
    </p>
    <section class="paper-card">
      <LatestUpdates />
    </section>
    <p class="paper-note paper-sticky">
      <template v-if="next">
        Next up
        <strong class="paper-note__event">{{ next.title }} {{ shortTime(new Date(next.start)) }}</strong>
        {{ countdown }}
      </template>
      <template v-else>
        Next up
        <strong class="paper-note__event">Nothing booked</strong>
      </template>
    </p>
  </div>
  <ul v-if="upcoming.length" class="paper-week">
    <li v-for="entry in upcoming.slice(0, 5)" :key="entry.key" class="paper-week__day">
      <AppIcon :name="conditionIcon(entry.condition, entry.pod)" :size="28" bold :class="entry.condition.id === 800 || entry.condition.id === 801 ? 'paper-week__sun' : 'paper-week__rain'" />
      <strong class="paper-week__label">{{ entry.label }}</strong>
      <span>{{ entry.high }}° <span class="paper-week__low">{{ entry.low }}°</span></span>
    </li>
  </ul>
  <News />
</template>

<style scoped>
.paper-desk {
  display: grid;
  flex-shrink: 0;
  grid-template-columns: 12.25rem minmax(0, 1fr) 12.25rem;
  align-items: start;
  gap: 1.25rem;
}

.paper-calendar {
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--surface);
  box-shadow: var(--shadow-lifted);
  transform: rotate(-2deg);
  text-align: center;
}

/* Two holes in the binding */
.paper-calendar__month {
  display: block;
  padding: 1.25rem 0 0.6rem;
  background: radial-gradient(circle at 25% 0.85rem, rgba(60, 20, 10, 0.5) 5px, transparent 5.5px), radial-gradient(circle at 75% 0.85rem, rgba(60, 20, 10, 0.5) 5px, transparent 5.5px), rgb(212, 80, 47);
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--on-accent);
}

.paper-calendar__day {
  display: block;
  font-size: 7.25rem;
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.05em;
  color: var(--ink-100);
}

.paper-calendar__weekday {
  display: block;
  padding-bottom: 1.4rem;
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--ink-70);
}

/* An index card. The type sits on the rules, so both share --line */
.paper-card {
  --line: 2.25rem;
  min-height: 14.75rem;
  padding: 0.75rem 1.6rem 1.5rem;
  border-radius: var(--radius-lg);
  background:
    linear-gradient(var(--accent), var(--accent)) 0 3.25rem / 100% 2px no-repeat,
    repeating-linear-gradient(transparent 0 calc(var(--line) - 1px), var(--card-rule) 0 var(--line)) 0 3.25rem,
    var(--surface);
  box-shadow: var(--shadow-lifted);

  :deep(.overview-pane_group) {
    gap: 0.6rem;
  }

  :deep(.divider-label) {
    height: 2.25rem;
    padding: 0;
    border: 0;
    font-size: var(--text-lg);
    font-weight: 700;
    letter-spacing: 0;
    text-transform: none;
    color: var(--ink-100);

    > .iconify {
      display: none;
    }
  }

  :deep(.summary__text) {
    font-size: 1.375rem;
    line-height: var(--line);
    color: var(--ink-70);
  }

  :deep(.summary__priority) {
    font-weight: 700;
  }
}

.paper-note {
  min-height: 12.1rem;
  padding: 1.6rem 1.1rem 1.25rem;
  transform: rotate(2.5deg);
  font-size: 1.2rem;
  line-height: 1.25;
}

.paper-note__event {
  display: block;
  margin: 0.4rem 0 0.7rem;
  font-size: 2rem;
  font-weight: 600;
  line-height: 1.05;
  overflow-wrap: anywhere;
}

.paper-week {
  display: grid;
  flex-shrink: 0;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.paper-week__day {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.7rem 0.85rem;
  border-radius: 1.1rem;
  background: var(--surface);
  box-shadow: var(--shadow-card);
  font-size: 1.05rem;
  font-weight: 600;
  white-space: nowrap;
}

.paper-week__label {
  flex: 1;
  font-weight: 700;
}

.paper-week__low {
  font-weight: 500;
  color: var(--ink-70);
}

.paper-week__sun {
  color: var(--sun);
}

.paper-week__rain {
  color: var(--rain);
}

@container (width < 54rem) {
  .paper-week__day {
    flex-direction: column;
    gap: 0.2rem;
    padding: 0.7rem 0.25rem;
  }
}

/* Phones: the calendar and the note side by side over the card */
@container (width < 42rem) {
  .paper-desk {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .paper-card {
    grid-column: 1 / -1;
    order: 1;
    padding: 0.75rem 1.1rem 1.25rem;
  }

  .paper-calendar__day {
    font-size: 5.5rem;
  }

  .paper-calendar__weekday {
    padding-bottom: 0.9rem;
  }

  .paper-note {
    min-height: 10rem;
  }

  .paper-note__event {
    font-size: 1.6rem;
  }

  .paper-week {
    gap: 0.4rem;
  }

  .paper-week__low {
    display: block;
    text-align: center;
  }
}
</style>
