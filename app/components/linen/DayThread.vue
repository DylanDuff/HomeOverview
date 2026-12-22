<script setup lang="ts">
// Today as a line of stitching, 6am to 10pm: sewn up to now, where the
// needle is, and only marked out after that. Each timed event is a flower.
const DAY_START = 6
const DAY_END = 22
// Labels closer than this (hours) would run into each other, so the later
// one goes above the thread
const LABEL_HOURS = 3.2

const { now, hour } = useDateTime()
const { timed } = useDayEvents(0)

const position = (time: number) => Math.min(100, Math.max(0, ((time - DAY_START) / (DAY_END - DAY_START)) * 100))
const needle = computed(() => position(hour.value))

const flowers = computed(() => {
  let previous = -Infinity
  let above = false
  return timed.value.map((event) => {
    const start = new Date(eventStart(event))
    const time = start.getHours() + start.getMinutes() / 60
    above = time - previous < LABEL_HOURS && !above
    previous = time
    return { key: `${event.title}-${event.start}`, title: event.title, time: shortTime(start), left: position(time), past: eventEnd(event) <= now.value, above }
  })
})

// Positions depend on the local time zone, so they wait for the browser
const mounted = ref(false)
onMounted(() => { mounted.value = true })
</script>

<template>
  <div class="day-thread">
    <template v-if="mounted">
      <span class="day-thread__sewn" :style="{ width: `${needle}%` }" />
      <span class="day-thread__ahead" :style="{ left: `calc(${needle}% + 3.25rem)` }" />
      <svg class="day-thread__needle" :style="{ left: `${needle}%` }" viewBox="-10 -5 64 10" aria-hidden="true">
        <path d="M-4-3 44-1.5 52 0 44 1.5-4 3Q-9 0-4-3z" fill="var(--steel)" />
        <ellipse cx="2" rx="4" ry="1.2" fill="var(--page-bg)" />
      </svg>
      <div
        v-for="flower in flowers"
        :key="flower.key"
        class="day-thread__event"
        :class="{ 'day-thread__event--past': flower.past, 'day-thread__event--above': flower.above, 'day-thread__event--first': flower.left < 8, 'day-thread__event--last': flower.left > 92 }"
        :style="{ left: `${flower.left}%` }"
      >
        <svg class="day-thread__flower" viewBox="-18 -18 36 36" aria-hidden="true"><LinenFlower /></svg>
        <span class="day-thread__label"><strong>{{ flower.time }}</strong> <span class="day-thread__title">{{ flower.title }}</span></span>
      </div>
    </template>
  </div>
</template>

<style scoped>
.day-thread {
  --line: 2.6rem;
  position: relative;
  flex-shrink: 0;
  height: 5.6rem;
}

.day-thread__sewn,
.day-thread__ahead {
  position: absolute;
  top: calc(var(--line) - 2px);
  height: 4px;
}

.day-thread__sewn {
  left: 0;
  background: repeating-linear-gradient(90deg, var(--leaf) 0 0.9rem, transparent 0.9rem 1.25rem);
}

.day-thread__ahead {
  right: 0;
  background: radial-gradient(circle, var(--ink-40) 1.5px, transparent 2px) 0 50% / 0.65rem 4px;
}

.day-thread__needle {
  position: absolute;
  top: calc(var(--line) - 5px);
  width: 4rem;
  height: 10px;
}

.day-thread__event {
  position: absolute;
  top: calc(var(--line) - 1.1rem);
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 0;
  color: var(--clay);
}

.day-thread__event--past {
  color: var(--leaf-light);
}

.day-thread__flower {
  flex-shrink: 0;
  width: 2.2rem;
  height: 2.2rem;
}

.day-thread__label {
  margin-top: 0.15rem;
  font-size: 1.05rem;
  white-space: nowrap;
  color: var(--ink-90);
}

.day-thread__event--above .day-thread__label {
  order: -1;
  margin: -1.85rem 0 0.25rem;
}

/* Near the ends, labels lean inwards */
.day-thread__event--first {
  align-items: flex-start;

  .day-thread__flower {
    margin-left: -1.1rem;
  }
}

.day-thread__event--last {
  align-items: flex-end;

  .day-thread__flower {
    margin-right: -1.1rem;
  }
}

@container (width < 42rem) {
  .day-thread__label {
    display: flex;
    flex-direction: column;
    align-items: center;
    font-size: var(--text-sm);
    line-height: 1.2;
  }

  .day-thread__title {
    max-width: 5.5rem;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .day-thread__event--above .day-thread__label {
    margin-top: -2.3rem;
  }
}
</style>
