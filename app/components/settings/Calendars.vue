<script setup lang="ts">
import type { CalendarSource } from '#shared/types/home'

// Settings page section: which Home Assistant calendars (local, CalDAV /
// iCloud, Google…) the dashboard's calendar shows. Shared by the household
// (server/utils/calendarConfig.ts); each change saves at once and open
// dashboards reload the calendar over the live stream.
// Not awaited: the page renders while the list loads
const { data: calendars, refresh } = useFetch<CalendarSource[]>('/api/calendars', { key: 'calendar-sources', default: () => [] })

const SHOW_HIDE = [{ value: true, label: 'Show' }, { value: false, label: 'Hide' }]

const saving = ref(false)
const error = ref<string | null>(null)

async function setShown(entityId: string, shown: boolean) {
  const hidden = calendars.value
    .filter(calendar => (calendar.entityId === entityId ? !shown : !calendar.shown))
    .map(calendar => calendar.entityId)
  saving.value = true
  error.value = null
  try {
    calendars.value = await $fetch<CalendarSource[]>('/api/calendars', { method: 'PUT', body: { hidden } })
  }
  catch (failure) {
    error.value = (failure as { data?: { message?: string } }).data?.message ?? 'Couldn\'t save the calendars.'
    await refresh()
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <SettingsGroup title="Calendars" description="Shared by every screen in the house. New calendars in Home Assistant show until you hide them.">
    <ul class="calendars__list">
      <SettingsItem v-for="calendar in calendars" :key="calendar.entityId" icon="calendar" :title="calendar.name">
        <SegmentedControl
          class="calendars__toggle"
          :model-value="calendar.shown"
          :options="SHOW_HIDE"
          :label="`Show ${calendar.name}`"
          :aria-disabled="saving"
          @update:model-value="shown => saving || setShown(calendar.entityId, shown)"
        />
      </SettingsItem>
    </ul>
    <p v-if="calendars.length === 0" class="calendars__hint">Home Assistant has no calendars yet. Add one there (e.g. CalDAV for iCloud) and it appears here.</p>
  </SettingsGroup>
  <p class="calendars__hint">Calendars that sync from elsewhere (iCloud via CalDAV, Google) refresh in Home Assistant about every 15 minutes.</p>
  <p v-if="error" class="calendars__error">{{ error }}</p>
</template>

<style scoped>
.calendars__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.calendars__toggle {
  flex: 0 0 9rem;
}

.calendars__hint {
  padding: 1rem 0;
  font-size: var(--text-sm);
  color: var(--ink-50);
}

.calendars__error {
  font-size: var(--text-sm);
  color: var(--danger);
}
</style>
