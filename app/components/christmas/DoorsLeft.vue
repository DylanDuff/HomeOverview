<script setup lang="ts">
// The next few doors in a row, each with the first thing on that day. Only
// while there are doors left to open.
const MAX_DOORS = 4

const { now } = useDateTime()
const { events } = storeToRefs(useCalendarStore())

const doors = computed(() => {
  const today = adventDay(new Date(now.value))
  if (!today) return []
  return Array.from({ length: Math.min(MAX_DOORS, 26 - today) }, (_, offset) => {
    const day = today + offset
    const date = new Date(now.value)
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() + offset)
    const start = date.getTime()
    const end = date.setDate(date.getDate() + 1)
    const first = (events.value ?? []).find(event => !event.allDay && eventStart(event) >= Math.max(start, now.value) && eventStart(event) < end)
    const name = offset === 0 ? 'Today' : day === 24 ? 'Eve' : day === 25 ? 'Christmas' : ''
    return {
      day,
      title: name || (first ? shortTime(new Date(first.start)) : 'Free'),
      detail: first ? `${name ? `${shortTime(new Date(first.start))} ` : ''}${first.title}` : offset === 0 ? 'Nothing else on' : 'Nothing booked',
    }
  })
})
</script>

<template>
  <ol v-if="doors.length" class="doors-left" aria-label="Doors left">
    <ChristmasDoor v-for="(door, index) in doors" :key="door.day" class="doors-left__door" :day="door.day" :state="index === 0 ? 'today' : 'shut'">
      <strong class="doors-left__title">{{ door.title }}</strong>
      <span class="doors-left__detail">{{ door.detail }}</span>
    </ChristmasDoor>
  </ol>
</template>

<style scoped>
.doors-left {
  display: grid;
  flex-shrink: 0;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.doors-left__door {
  height: 5.75rem;
  padding: 0.6rem 0.4rem 0;

  &:nth-child(2) {
    --door: var(--pine);
  }

  &:nth-child(4) {
    --door: var(--old-gold);
  }
}

.doors-left__title {
  font-family: var(--font-display);
  font-size: 1.5rem;
  font-variant-numeric: lining-nums;
  line-height: 1.15;
}

.doors-left__detail {
  max-width: 100%;
  overflow: hidden;
  font-size: var(--text-base);
  text-overflow: ellipsis;
  white-space: nowrap;
}

@container (width < 42rem) {
  .doors-left {
    grid-auto-flow: row;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
