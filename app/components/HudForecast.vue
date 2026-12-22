<script setup lang="ts">
// The HUD header's forecast table: a row a day, each with its low to high
// drawn as a bar on a scale the days share.
const MAX_DAYS = 5

const { upcoming } = useForecast()

const rows = computed(() => {
  const days = upcoming.value.slice(0, MAX_DAYS)
  const coldest = Math.min(...days.map(day => day.low))
  const range = Math.max(1, Math.max(...days.map(day => day.high)) - coldest)
  const percent = (degrees: number) => `${(degrees / range) * 100}%`
  return days.map(day => ({ ...day, bar: { left: percent(day.low - coldest), width: percent(day.high - day.low) } }))
})
</script>

<template>
  <ul class="hud-forecast">
    <li v-for="day in rows" :key="day.key" class="hud-forecast__day">
      <span class="hud-forecast__label">{{ day.label }}</span>
      <AppIcon :name="conditionIcon(day.condition, day.pod)" :size="18" />
      <span class="hud-forecast__label">{{ day.low }}°</span>
      <span class="hud-forecast__scale"><span class="hud-forecast__bar" :style="day.bar" /></span>
      <span>{{ day.high }}°</span>
      <span class="hud-forecast__rain" :class="{ 'hud-forecast__label': day.pop === 0 }">{{ day.pop }}%</span>
    </li>
  </ul>
</template>

<style scoped>
.hud-forecast {
  margin: 0;
  padding: 0.6rem 1rem;
  list-style: none;
}

.hud-forecast__day {
  display: grid;
  grid-template-columns: 2.75rem 1.5rem 2rem minmax(0, 1fr) 2rem 2.75rem;
  align-items: center;
  gap: 0.5rem;
  height: 1.75rem;
}

.hud-forecast__label {
  color: var(--ink-50);
}

.hud-forecast__scale {
  position: relative;
  height: 7px;
  border-inline: 1px solid var(--hud-line);
  /* The scale the bars sit on */
  background: linear-gradient(var(--hud-hairline), var(--hud-hairline)) 0 50% / 100% 1px no-repeat;
}

.hud-forecast__bar {
  position: absolute;
  inset-block: 2px;
  background: var(--ink-100);
}

.hud-forecast__rain {
  text-align: right;
}

/* In step with HudHeader's stacked layout */
@container (width < 42rem) {
  .hud-forecast {
    padding-inline: 0.75rem;
  }
}
</style>
