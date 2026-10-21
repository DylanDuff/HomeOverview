<script setup lang="ts">
// Compact current-month grid (weeks start Monday). Today is highlighted,
// days in `eventDates` get a dot, and tapping one of those emits `select`.
const props = defineProps<{ eventDates: Set<string> }>()
const emit = defineEmits<{ select: [date: string] }>()

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

// Recomputes as the clock ticks, so the grid rolls over at midnight
const { formattedDate } = useDateTime()

const month = computed(() => {
  void formattedDate.value
  const today = new Date()
  const year = today.getFullYear()
  const monthIndex = today.getMonth()
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  // getDay(): Sunday = 0; shift so Monday = 0
  const leadingBlanks = (new Date(year, monthIndex, 1).getDay() + 6) % 7

  const days = Array.from({ length: daysInMonth }, (_, i) => {
    const date = new Date(year, monthIndex, i + 1).toLocaleDateString('en-CA')
    return {
      date,
      day: i + 1,
      isToday: i + 1 === today.getDate(),
      isPast: i + 1 < today.getDate(),
      hasEvents: props.eventDates.has(date),
    }
  })

  return {
    title: today.toLocaleDateString('en-AU', { month: 'long', year: 'numeric' }),
    leadingBlanks,
    days,
  }
})
</script>

<template>
  <div class="mini-month">
    <div class="mini-month__title">{{ month.title }}</div>
    <div class="mini-month__grid">
      <span v-for="(weekday, i) in WEEKDAYS" :key="`w${i}`" class="mini-month__weekday">{{ weekday }}</span>
      <span v-for="n in month.leadingBlanks" :key="`b${n}`" />
      <button
        v-for="day in month.days"
        :key="day.date"
        class="mini-month__day"
        :class="{
          'mini-month__day--today': day.isToday,
          'mini-month__day--past': day.isPast,
        }"
        :disabled="!day.hasEvents"
        @click="emit('select', day.date)"
      >
        {{ day.day }}
        <span v-if="day.hasEvents" class="mini-month__dot" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.mini-month {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.mini-month__title {
  font-size: var(--text-base);
  font-weight: 500;
  color: var(--white-trans-90);
}

.mini-month__grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  row-gap: 0.15rem;
  text-align: center;
}

.mini-month__weekday {
  padding-bottom: 0.2rem;
  font-size: var(--text-xs);
  color: var(--white-trans-40);
}

.mini-month__day {
  position: relative;
  aspect-ratio: 1;
  border: none;
  border-radius: 50%;
  background: none;
  font: inherit;
  font-size: var(--text-sm);
  color: var(--white-trans-80);
  font-variant-numeric: tabular-nums;
  cursor: pointer;

  &:disabled {
    cursor: default;
  }
}

.mini-month__day--past {
  color: var(--white-trans-30);
}

.mini-month__day--today {
  background: rgb(180, 140, 255);
  color: rgb(20, 12, 40);
  font-weight: 600;
}

.mini-month__dot {
  position: absolute;
  bottom: 12%;
  left: 50%;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: rgb(180, 140, 255);
  transform: translateX(-50%);

  .mini-month__day--today & {
    background: rgb(20, 12, 40);
  }
}
</style>
