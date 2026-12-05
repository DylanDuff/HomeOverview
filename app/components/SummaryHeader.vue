<script setup lang="ts">
import { summaryTokens } from '~/composables/useSummaryParser'

const { hour, formattedTime, formattedDate } = useDateTime()

// Long-press the time to open settings
const timePress = useLongPress({ onTap: () => {}, onLongPress: () => navigateTo('/settings') })

const { emails } = storeToRefs(useEmailStore())
const { data: updatesData } = storeToRefs(useUpdatesStore())

const greeting = computed(() => {
  const h = hour.value
  if (h >= 5 && h < 12) return 'Good morning'
  if (h >= 12 && h < 17) return 'Good afternoon'
  if (h >= 17 && h < 21) return 'Good evening'
  return 'Good night'
})

// Read messages (an IMAP account showing its latest) don't need attention
const emailCount = computed(() => emails.value.filter(email => email.unread !== false).length)

const calendarCount = computed(() => {
  if (!updatesData.value) return 0
  return summaryTokens(updatesData.value).filter(token => token.type === 'calendar').length
})

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}
</script>

<template>
  <!-- Greeting on the left, weather in the space to its right; stacked when the column is narrow -->
  <div class="flex flex-col gap-6 @3xl:flex-row @3xl:items-start @3xl:justify-between @3xl:gap-8">
  <div class="flex flex-col gap-1 min-w-0">
    <h1 class="text-lg @3xl:text-2xl font-light mb-3 self-start" v-on="timePress">{{ formattedTime }} • {{ formattedDate }}</h1>
    <h2 class="text-3xl @3xl:text-5xl text-(--ink-100) mb-2">{{ greeting }}, Dylan.</h2>
    <h3 v-if="calendarCount || emailCount" class="text-3xl @3xl:text-5xl text-(--ink-100)">
      You have
      <template v-if="calendarCount">{{ plural(calendarCount, 'event') }} &amp; </template>{{ plural(emailCount, 'email') }}.
    </h3>
    <h3 v-else class="text-3xl @3xl:text-5xl text-(--ink-100) opacity-40">Loading…</h3>
  </div>
  <WeatherGlance />
  </div>
</template>
