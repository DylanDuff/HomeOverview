<script setup lang="ts">
// Settings page section: maintenance and debugging. Everything here is
// for this screen only.
const { debugPanel } = storeToRefs(useSettingsStore())
const { refreshAll } = useAppStore()
const kiosk = useKiosk()
const onFrame = useOnFrame()

const REFRESH_FEEDBACK_MS = 1200
const refreshState = ref<'idle' | 'refreshing' | 'done'>('idle')
const refreshLabel = computed(() => ({ idle: 'Refresh data', refreshing: 'Refreshing…', done: 'Refreshed' })[refreshState.value])

function refresh() {
  if (refreshState.value !== 'idle') return
  refreshAll()
  refreshState.value = 'refreshing'
  setTimeout(() => {
    refreshState.value = 'done'
    setTimeout(() => { refreshState.value = 'idle' }, REFRESH_FEEDBACK_MS)
  }, REFRESH_FEEDBACK_MS)
}
</script>

<template>
  <SettingsGroup title="Data" description="Weather, calendar, lists and the home normally update by themselves.">
    <SettingsRow label="Fetch everything again" hint="For when something looks out of date." inline>
      <SettingsButton icon="refresh" :spin="refreshState === 'refreshing'" :disabled="refreshState !== 'idle'" @click="refresh">
        {{ refreshLabel }}
      </SettingsButton>
    </SettingsRow>
    <SettingsRow v-if="onFrame" label="Reload the page" hint="Starts the dashboard fresh on this frame." inline>
      <SettingsButton icon="restart" @click="kiosk.bridge?.reload()">Reload page</SettingsButton>
    </SettingsRow>
  </SettingsGroup>

  <SettingsGroup title="Debugging" description="This screen only.">
    <SettingsRow label="Scene debug panel" hint="Tune the sky: time of day, weather, moon. Off hands it back to real time." inline>
      <SegmentedControl
        v-model="debugPanel"
        :options="[{ value: false, label: 'Off' }, { value: true, label: 'On' }]"
        label="Scene debug panel"
      />
    </SettingsRow>
  </SettingsGroup>
</template>
