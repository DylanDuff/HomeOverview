<script setup lang="ts">
import { summaryTokens } from '~/composables/useSummaryParser'

const { hour, formattedTime, formattedDate } = useDateTime()

// Long-press the time to open settings
const settings = useSettingsStore()
const timePress = useLongPress({ onTap: () => {}, onLongPress: () => settings.open() })

const { emails } = storeToRefs(useEmailStore())
const { data: updatesData } = storeToRefs(useUpdatesStore())

const greeting = computed(() => {
  const h = hour.value
  if (h >= 5 && h < 12) return 'Good morning'
  if (h >= 12 && h < 17) return 'Good afternoon'
  if (h >= 17 && h < 21) return 'Good evening'
  return 'Good night'
})

const emailCount = computed(() => emails.value.length)

const calendarCount = computed(() => {
  if (!updatesData.value) return 0
  return summaryTokens(updatesData.value).filter(token => token.type === 'calendar').length
})

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}
</script>

<template>
  <!-- Greeting on the left, weather in the space to its right -->
  <div class="flex items-start justify-between gap-8">
  <div class="flex flex-col gap-1 min-w-0">
    <h1 class="text-2xl font-light mb-3 self-start" v-on="timePress">{{ formattedTime }} • {{ formattedDate }}</h1>
    <h2 class="text-5xl text-(--ink-100) mb-2">{{ greeting }}, Dylan.</h2>
    <h3 v-if="calendarCount || emailCount" class="text-5xl text-(--ink-100)">
      You have
      <template v-if="calendarCount">{{ plural(calendarCount, 'event') }} &amp; </template>{{ plural(emailCount, 'email') }}.
    </h3>
    <h3 v-else class="text-5xl text-(--ink-100) opacity-40">Loading…</h3>
  </div>
  <WeatherGlance />
  </div>
</template>
