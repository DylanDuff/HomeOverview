<script setup lang="ts">
import type { SolarIconName } from '~/utils/solarIcons'
import type { TokenSegment, TokenType } from '~/composables/useSummaryParser'

const props = defineProps<{ segment: TokenSegment }>()

const ICONS: Record<TokenType, SolarIconName> = {
  deadline: 'stopwatch',
  action: 'arrow-right',
  'weather-alert': 'cloud-bolt',
  calendar: 'calendar',
  fyi: 'info-circle',
}

const icon = computed(() => ICONS[props.segment.type])

function formatDate(dateStr: string): string {
  const target = new Date(`${dateStr}T00:00:00`)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const diff = Math.round((target.getTime() - today.getTime()) / 86_400_000)

  if (diff === 0) return 'today'
  if (diff === 1) return 'tomorrow'
  if (diff > 1 && diff <= 6) return `in ${diff} days`
  return target.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
</script>

<template>
  <span class="summary-chip" :class="`chip-${segment.type}`">
    <AppIcon :name="icon" :size="11" />
    <span>{{ segment.content }}</span>
    <span v-if="segment.date" class="chip-date">{{ formatDate(segment.date) }}</span>
  </span>
</template>
