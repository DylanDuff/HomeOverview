<script setup lang="ts">
import type { CalendarEvent } from '#shared/types/home'

// The next (or current) timed event as a large card, readable across the room
const props = defineProps<{
  event: CalendarEvent
  // Calendar colour for the tint; accent when only one calendar shows
  colour?: string
  // Calendar name, only passed when several calendars show
  calendarName?: string
}>()

const { now } = useDateTime()

const started = computed(() => eventStart(props.event) <= now.value)

const countdown = computed(() => started.value
  ? `ends ${startsIn(eventEnd(props.event), now.value)}`
  : startsIn(eventStart(props.event), now.value))

const place = computed(() => [props.event.location, props.calendarName].filter(Boolean).join(' · '))
</script>

<template>
  <article class="up-next" :style="{ '--up-next-tint': colour ?? 'var(--accent)' }">
    <header class="up-next__label">
      <span>{{ started ? 'Happening now' : 'Next up' }}</span>
      <span class="up-next__countdown">{{ countdown }}</span>
    </header>
    <h3 class="up-next__title">{{ event.title }}</h3>
    <p class="up-next__meta">{{ timeRange(event) }}</p>
    <p v-if="place" class="up-next__meta">{{ place }}</p>
  </article>
</template>

<style scoped>
.up-next {
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  padding: 0.9rem 0.9rem 0.85rem;
  border-radius: var(--radius-lg);
  overflow: hidden;

  /* Tint without color-mix() (Chrome 106): the colour at low opacity */
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    background: var(--up-next-tint);
    opacity: 0.16;
  }
}

.up-next__label {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: var(--text-xs);
  font-weight: 500;
  letter-spacing: 0.3px;
  color: var(--ink-60);
}

.up-next__countdown {
  font-weight: 600;
  color: var(--ink-100);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.up-next__title {
  margin: 0.25rem 0 0;
  font-size: var(--text-xl);
  font-weight: 600;
  line-height: 1.15;
  color: var(--ink-100);
}

.up-next__meta {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--ink-70);
}
</style>
