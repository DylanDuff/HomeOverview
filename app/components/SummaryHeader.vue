<script setup lang="ts">
import type { ThemePartProps } from '~/utils/themeParts'

const props = defineProps<ThemePartProps>()
const { formattedTime, formattedDate } = useDateTime()
const { greeting, counts, dayLine } = useGreeting(() => props.layout)
const { timePress, pickPress, picking } = useHeaderPress()

// Every layout but the weekday one counts no email and leads with its own
// section, so the greeting shrinks to one line without the weather
const compact = computed(() => props.layout !== 'weekday')
</script>

<template>
  <!-- Compact: time over a one-line greeting, for the layouts that lead with their own section -->
  <div v-if="compact" class="pr-(--chevron-space) flex flex-col gap-1">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <h1 class="text-lg @3xl:text-xl font-light" v-on="timePress">{{ formattedTime }} • {{ formattedDate }}</h1>
      <ThemePart name="headerBadge" />
    </div>
    <h2 class="summary-greeting text-[1.75rem] leading-tight @3xl:text-[2.5rem] text-(--ink-100)" v-on="pickPress">
      {{ greeting }}, Dylan. <span class="text-(--ink-70)">{{ dayLine }}</span>
    </h2>
  </div>
  <!-- Greeting on the left, weather in the space to its right; stacked when the column is narrow -->
  <div v-else class="pr-(--chevron-space) flex flex-col gap-5 @3xl:flex-row @3xl:items-start @3xl:justify-between @3xl:gap-8">
  <div class="flex flex-col gap-1 min-w-0">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2 mb-1 @3xl:mb-3">
      <h1 class="text-lg @3xl:text-2xl font-light" v-on="timePress">{{ formattedTime }} • {{ formattedDate }}</h1>
      <ThemePart name="headerBadge" />
    </div>
    <h2 class="summary-greeting text-[1.75rem] leading-tight @3xl:text-5xl @3xl:leading-none text-(--ink-100) mb-1 @3xl:mb-2" v-on="pickPress">{{ greeting }}, Dylan.</h2>
    <h3 v-if="counts" class="summary-greeting text-[1.75rem] leading-tight @3xl:text-5xl @3xl:leading-none text-(--ink-100)">You have {{ counts }}.</h3>
    <h3 v-else class="summary-greeting text-[1.75rem] leading-tight @3xl:text-5xl @3xl:leading-none text-(--ink-100) opacity-40">Loading…</h3>
  </div>
  <WeatherGlance />
  </div>
  <LayoutPicker v-model:open="picking" />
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
