<script setup lang="ts">
import type { ThemePartProps } from '~/utils/themeParts'

// Ink's weekday column: a front page. The next event is the headline, the
// summary is the lead story with a drop cap, the forecast is a table beside
// it and the news runs in columns underneath. docs/themes.md#ink.
defineProps<ThemePartProps>()

const { now } = useDateTime()
const { next, countdown } = useNextEvent()

const headline = computed(() => {
  if (!next.value) return 'Nothing booked'
  const start = eventStart(next.value)
  const days = daysUntil(localDateOf(start), now.value)
  const day = days === 0 ? '' : days === 1 ? ' tomorrow' : ` ${relativeDayLabel(localDateOf(start))}`
  return `${next.value.title}${day} at ${shortTime(new Date(start))}`
})

// "In 1h 48m, Station Street". A later day is already in the headline
const deck = computed(() => [countdown.value.startsWith('in ') ? countdown.value : '', next.value?.location]
  .filter(Boolean).join(', '))
</script>

<template>
  <InkHeader :layout="layout" />
  <div class="ink-front">
    <article class="ink-front__lead">
      <h2 class="ink-front__headline">{{ headline }}</h2>
      <p class="ink-front__deck">{{ deck }}</p>
      <LatestUpdates />
    </article>
    <InkForecast />
  </div>
  <News />
</template>

<style scoped>
.ink-front {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(16rem, 30%);
  color: var(--ink-100);
}

.ink-front__lead {
  padding-right: 1.6rem;
  border-right: 1px solid var(--ink-40);
}

.ink-front__headline {
  font-family: var(--font-display);
  font-size: clamp(2.5rem, 6.6cqw, 5rem);
  font-weight: 600;
  line-height: 0.98;
  letter-spacing: -0.03em;
  text-wrap: balance;
}

.ink-front__deck {
  min-height: 1.5em;
  margin: 0.4rem 0 0.5rem;
  padding-right: 8rem;
  font-size: var(--text-xl);
  font-style: italic;
  color: var(--ink-80);

  &::first-letter {
    text-transform: uppercase;
  }
}

/* The lead story: larger, with a drop cap. LatestUpdates' heading loses its
   title, and what's left (when it was updated) moves up beside the deck */
.ink-front__lead :deep(.overview-pane_group) {
  position: relative;
}

.ink-front__lead :deep(.divider-label) {
  position: absolute;
  right: 0;
  bottom: 100%;
  width: auto;
  margin-bottom: 0.4rem;
  padding: 0;
  border: 0;
  font-style: italic;

  > .iconify,
  > .updates__title {
    display: none;
  }
}

.ink-front__lead :deep(.summary__text) {
  display: flow-root;
  font-size: 1.8rem;
  line-height: 1.32;
  color: var(--ink-80);

  &::first-letter {
    float: left;
    padding: 0.08em 0.1em 0 0;
    font-size: 3.5em;
    font-weight: 600;
    line-height: 0.74;
    color: var(--ink-100);
  }
}

@container (width < 42rem) {
  .ink-front {
    grid-template-columns: minmax(0, 1fr);
    gap: 1.5rem;
  }

  .ink-front__lead {
    padding: 0;
    border: 0;
  }

  .ink-front__lead :deep(.summary__text) {
    font-size: var(--text-xl);
  }
}
</style>
