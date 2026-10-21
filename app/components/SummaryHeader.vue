<script setup lang="ts">
import { parseSummary } from '~/composables/useSummaryParser'

const { hour, formattedTime, formattedDate } = useDateTime()

const { data: emailData } = storeToRefs(useEmailStore())
const { data: updatesData } = storeToRefs(useUpdatesStore())

const greeting = computed(() => {
  const h = hour.value
  if (h >= 5 && h < 12) return 'Good morning'
  if (h >= 12 && h < 17) return 'Good afternoon'
  if (h >= 17 && h < 21) return 'Good evening'
  return 'Good night'
})

const keepCount = computed(() =>
  emailData.value?.actions.filter(a => a.action === 'KEEP').length ?? 0
)

const calendarCount = computed(() => {
  if (!updatesData.value?.output) return 0
  return parseSummary(updatesData.value.output).filter(s => s.type === 'calendar').length
})

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}
</script>

<template>
  <div class="flex flex-col gap-1">
    <h1 class="text-lg font-light">{{ formattedTime }} • {{ formattedDate }}</h1>
    <h2 class="text-4xl text-white mb-2">{{ greeting }}, Dylan.</h2>
    <h3 v-if="calendarCount || keepCount" class="text-4xl text-white">
      You have
      <template v-if="calendarCount">{{ plural(calendarCount, 'event') }} &amp; </template>{{ plural(keepCount, 'email') }}.
    </h3>
    <h3 v-else class="text-4xl text-white opacity-40">Loading…</h3>
  </div>
</template>
