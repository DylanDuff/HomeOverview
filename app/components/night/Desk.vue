<script setup lang="ts">
import type { ThemePartProps } from '~/utils/themeParts'

// Night's weekday column: the dial, with the greeting, the summary and
// what's left of today beside it. docs/themes.md#night.
const props = defineProps<ThemePartProps>()

const MAX_EVENTS = 3

const { greeting } = useGreeting(() => props.layout)
const { remaining } = useDayEvents(0)
</script>

<template>
  <NightHeader :layout="layout" />
  <section class="night-desk">
    <p class="night-desk__greeting">{{ greeting }}, Dylan</p>
    <LatestUpdates />
    <dl v-if="remaining.length" class="night-desk__events">
      <div v-for="event in remaining.slice(0, MAX_EVENTS)" :key="event.uid" class="night-desk__event">
        <dt class="night-desk__time">{{ shortTime(new Date(event.start)) }}</dt>
        <dd class="night-desk__title">{{ event.title }}</dd>
      </div>
    </dl>
  </section>
  <News />
</template>

<style scoped>
.night-desk__greeting {
  margin-bottom: 0.75rem;
  font-size: 1.25rem;
  color: var(--ink-60);
}

.night-desk__events {
  margin: 1.75rem 0 0;
  padding-top: 1rem;
  border-top: 1px solid var(--ink-10);
  font-size: 1.25rem;
}

.night-desk__event {
  display: flex;
  gap: 1rem;
  padding: 0.25rem 0;
}

.night-desk__time {
  width: 4.75rem;
  color: var(--lume);
}

.night-desk__title {
  margin: 0;
}
</style>
