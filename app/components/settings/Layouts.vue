<script setup lang="ts">
import type { CalendarSource } from '#shared/types/home'
import { LAYOUT_DETAILS, localDateKey, onHoliday, type LayoutConfig, type LayoutSchedule } from '#shared/utils/layouts'

// Settings page section: when each dashboard layout shows, which calendars
// mark days off, and holiday mode. Shared by the household
// (server/utils/layoutConfig.ts); each change saves at once and reaches
// every screen over the live stream. Docs: docs/layouts.md.
const layout = useLayoutStore()
const { config, scheduled } = storeToRefs(layout)
const schedule = computed(() => config.value?.schedule)
// Not awaited: the page renders while the list loads
const { data: calendars } = useFetch<CalendarSource[]>('/api/calendars', { key: 'calendar-sources', default: () => [] })

const TIMES: { key: keyof Pick<LayoutSchedule, 'dayStart' | 'eveningStart' | 'nightStart' | 'lateNightStart'>, label: string, hint: string }[] = [
  { key: 'dayStart', label: 'Day starts', hint: 'The night layout ends.' },
  { key: 'eveningStart', label: 'Evening starts', hint: 'Weekday or weekend evening, by what tomorrow is.' },
  { key: 'nightStart', label: 'Night, before a working day', hint: 'Sunday to Thursday. Earlier than the day start means after midnight.' },
  { key: 'lateNightStart', label: 'Night, before a day off', hint: 'Friday, Saturday and the eve of a day off.' },
]

const ON_OFF = [{ value: false, label: 'Off' }, { value: true, label: 'On' }]
const DAY_OFF = [{ value: true, label: 'Day off' }, { value: false, label: 'Ignore' }]
const HOLIDAY_DAYS = 7

const { now } = useDateTime()
const holiday = computed(() => !!schedule.value && onHoliday(schedule.value, new Date(now.value)))

const saving = ref(false)
const error = ref<string | null>(null)

async function save(patch: Partial<LayoutSchedule>) {
  saving.value = true
  error.value = null
  try {
    layout.applyConfig(await $fetch<LayoutConfig>('/api/layouts', { method: 'PUT', body: patch }))
  }
  catch (failure) {
    error.value = (failure as { data?: { message?: string } }).data?.message ?? 'Couldn\'t save the schedule.'
    await layout.refresh()
  }
  finally {
    saving.value = false
  }
}

function setHoliday(on: boolean) {
  const until = new Date(now.value)
  until.setDate(until.getDate() + HOLIDAY_DAYS - 1)
  save({ holidayUntil: on ? localDateKey(until) : null })
}

function setDayOff(entityId: string, dayOff: boolean) {
  const current = schedule.value?.dayOffCalendars ?? []
  save({ dayOffCalendars: dayOff ? [...current, entityId] : current.filter(id => id !== entityId) })
}

const value = (event: Event) => (event.target as HTMLInputElement).value
</script>

<template>
  <template v-if="schedule">
    <p class="layouts__now">Showing now: <strong>{{ LAYOUT_DETAILS[scheduled].label }}</strong></p>

    <SettingsGroup title="Holiday mode" description="Weekend layouts every day until it ends. Shared by every screen in the house.">
      <SettingsRow label="Holiday mode" inline>
        <SegmentedControl :model-value="holiday" :options="ON_OFF" label="Holiday mode" :aria-disabled="saving" @update:model-value="on => saving || setHoliday(on)" />
      </SettingsRow>
      <SettingsRow v-if="holiday" label="Until the end of">
        <SettingsInput type="date" :model-value="schedule.holidayUntil ?? ''" :min="localDateKey(new Date(now))" aria-label="Holiday mode until" @change="(event: Event) => value(event) && save({ holidayUntil: value(event) })" />
      </SettingsRow>
    </SettingsGroup>

    <SettingsGroup title="Schedule" description="When each layout starts. Weekends and days off use the weekend layouts.">
      <SettingsRow v-for="time in TIMES" :key="time.key" :label="time.label" :hint="time.hint" inline>
        <SettingsInput class="layouts__time" type="time" :model-value="schedule[time.key]" :aria-label="time.label" @change="(event: Event) => value(event) && save({ [time.key]: value(event) })" />
      </SettingsRow>
    </SettingsGroup>

    <SettingsGroup title="Days off" description="All-day events in these calendars are days off, like public holidays or leave.">
      <ul class="layouts__list">
        <SettingsItem v-for="calendar in calendars" :key="calendar.entityId" icon="calendar" :title="calendar.name">
          <SegmentedControl
            class="layouts__toggle"
            :model-value="schedule.dayOffCalendars.includes(calendar.entityId)"
            :options="DAY_OFF"
            :label="`Days off from ${calendar.name}`"
            :aria-disabled="saving"
            @update:model-value="dayOff => saving || setDayOff(calendar.entityId, dayOff)"
          />
        </SettingsItem>
      </ul>
      <p v-if="calendars.length === 0" class="layouts__hint">Home Assistant has no calendars yet. Add a holidays calendar there and it appears here.</p>
    </SettingsGroup>
    <p class="layouts__hint">Long press the greeting on the dashboard to pick a layout by hand. It holds until the schedule moves on.</p>
  </template>
  <p v-if="error" class="layouts__error">{{ error }}</p>
</template>

<style scoped>
.layouts__now {
  padding-bottom: 1rem;
  font-size: var(--text-base);
  color: var(--ink-70);

  strong {
    font-weight: 600;
    color: var(--ink-100);
  }
}

.layouts__time {
  width: 8.5rem;
}

.layouts__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.layouts__toggle {
  flex: 0 0 10rem;
}

.layouts__hint {
  padding: 1rem 0;
  font-size: var(--text-sm);
  color: var(--ink-50);
}

.layouts__error {
  font-size: var(--text-sm);
  color: var(--danger);
}
</style>
