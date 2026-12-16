<script setup lang="ts">
const { now, hour, formattedTime, formattedDate } = useDateTime()

// Long-press the time to dim the screen; a tap wakes it. Settings opens
// from the button in the bottom-left corner (OpenSettingsButton).
const { dim } = useScreenDim()
const timePress = useLongPress({ onTap: () => {}, onLongPress: dim })

const { theme } = storeToRefs(useThemeStore())
const { emails } = storeToRefs(useEmailStore())
const { events } = storeToRefs(useCalendarStore())

const greeting = computed(() => {
  const h = hour.value
  if (h >= 5 && h < 12) return 'Good morning'
  if (h >= 12 && h < 17) return 'Good afternoon'
  if (h >= 17 && h < 21) return 'Good evening'
  return 'Good night'
})

// Read messages (an account showing its latest) don't need attention
const emailCount = computed(() => emails.value.filter(email => email.unread).length)

// Events still to come today, from the calendar itself. Uses the shared
// clock so SSR and hydration agree.
const calendarCount = computed(() => {
  const today = new Date(now.value).toLocaleDateString('en-CA')
  return (events.value ?? []).filter(event => event.allDay
    ? event.start <= today && today < event.end
    : new Date(event.start).toLocaleDateString('en-CA') <= today && new Date(event.end).getTime() > now.value).length
})

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}
</script>

<template>
  <!-- Greeting on the left, weather in the space to its right; stacked when the column is narrow -->
  <div class="flex flex-col gap-5 @3xl:flex-row @3xl:items-start @3xl:justify-between @3xl:gap-8">
  <div class="flex flex-col gap-1 min-w-0">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2 mb-1 @3xl:mb-3">
      <h1 class="text-lg @3xl:text-2xl font-light" v-on="timePress">{{ formattedTime }} • {{ formattedDate }}</h1>
      <ChristmasCountdown v-if="theme === 'christmas'" />
    </div>
    <h2 class="summary-greeting text-[1.75rem] leading-tight @3xl:text-5xl @3xl:leading-none text-(--ink-100) mb-1 @3xl:mb-2">{{ greeting }}, Dylan.</h2>
    <h3 v-if="calendarCount || emailCount" class="summary-greeting text-[1.75rem] leading-tight @3xl:text-5xl @3xl:leading-none text-(--ink-100)">
      You have
      <template v-if="calendarCount">{{ plural(calendarCount, 'event') }} &amp; </template>{{ plural(emailCount, 'email') }}.
    </h3>
    <h3 v-else class="summary-greeting text-[1.75rem] leading-tight @3xl:text-5xl @3xl:leading-none text-(--ink-100) opacity-40">Loading…</h3>
  </div>
  <WeatherGlance />
  </div>
</template>

<style scoped>
/* Themes restyle the greeting through these tokens (main.css) */
.summary-greeting {
  font-family: var(--font-display);
  font-weight: var(--display-weight);
  font-style: var(--display-style);
  letter-spacing: var(--display-tracking);
}
</style>
