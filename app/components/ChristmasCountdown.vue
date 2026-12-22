<script setup lang="ts">
import type { ThemePartProps } from '~/utils/themeParts'

// "9 sleeps till Christmas" in the header while the Christmas theme is on
// (SummaryHeader). Counts whole calendar days on the shared clock, so SSR
// and hydration agree and it rolls over at midnight. After Christmas it
// counts to New Year, then to next Christmas.
defineProps<ThemePartProps>()

const { now } = useDateTime()

const DAY = 24 * 60 * 60 * 1000

function daysUntil(from: Date, month: number, day: number) {
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  let target = new Date(from.getFullYear(), month, day)
  if (target < today) target = new Date(from.getFullYear() + 1, month, day)
  return Math.round((target.getTime() - today.getTime()) / DAY)
}

const label = computed(() => {
  const date = new Date(now.value)
  const christmas = daysUntil(date, 11, 25)
  if (christmas === 0) return 'Merry Christmas!'
  if (christmas === 1) return 'Christmas Eve, one more sleep'
  if (date.getMonth() === 0 && date.getDate() === 1) return 'Happy New Year!'
  if (date.getMonth() === 11 && date.getDate() > 25) {
    const newYear = daysUntil(date, 0, 1)
    return `${newYear} ${newYear === 1 ? 'day' : 'days'} till New Year`
  }
  return `${christmas} sleeps till Christmas`
})
</script>

<template>
  <span class="christmas-countdown">
    <AppIcon name="gift" :size="18" bold />
    {{ label }}
  </span>
</template>

<style scoped>
.christmas-countdown {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.3rem 0.8rem 0.3rem 0.6rem;
  border-radius: var(--radius-pill);
  background: rgba(var(--accent-rgb), 0.9);
  color: var(--on-accent);
  font-size: var(--text-sm);
  font-weight: 600;
  letter-spacing: 0.01em;
  white-space: nowrap;
}
</style>
