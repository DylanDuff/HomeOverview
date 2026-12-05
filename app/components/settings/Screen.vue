<script setup lang="ts">
// Settings page section: the wall frame's screen (brightness, overnight
// sleep, dimming). Per device, and only meaningful on the frame, where
// plugins/kiosk.client.ts acts on them. Elsewhere it says so instead.
const settings = useSettingsStore()
const { brightness, sleepAt, wakeAt, idleDimMinutes, presenceEntity } = storeToRefs(settings)
const { entries: presenceEntries } = storeToRefs(usePresenceStore())
const kiosk = useKiosk()
const onFrame = useOnFrame()

const DEFAULT_BRIGHTNESS = 0.6
const DEFAULT_SLEEP_AT = '23:00'

const ON_OFF = [{ value: 'off', label: 'Off' }, { value: 'on', label: 'On' }]

const brightnessMode = computed({
  get: () => (brightness.value === null ? 'system' : 'custom'),
  set: (mode) => { brightness.value = mode === 'system' ? null : (brightness.value ?? DEFAULT_BRIGHTNESS) },
})
const brightnessPercent = computed({
  get: () => Math.round((brightness.value ?? DEFAULT_BRIGHTNESS) * 100),
  set: (percent) => { brightness.value = percent / 100 },
})

const scheduleEnabled = computed({
  get: () => (sleepAt.value ? 'on' : 'off'),
  set: (state) => { sleepAt.value = state === 'on' ? (sleepAt.value ?? DEFAULT_SLEEP_AT) : null },
})

const IDLE_OPTIONS = [
  { value: 0, label: 'Never' },
  { value: 5, label: '5 min' },
  { value: 15, label: '15 min' },
  { value: 30, label: '30 min' },
]

const presenceOptions = computed(() => [
  { value: null, label: 'Off' },
  ...presenceEntries.value.map(entry => ({ value: entry.entityId, label: entry.name })),
])

// Back to the dashboard first, so that's what shows when the screen returns
async function screenAction(action: 'dim' | 'sleep') {
  await navigateTo('/')
  if (action === 'dim') kiosk.bridge?.dim()
  else kiosk.bridge?.sleep(nextOccurrence(wakeAt.value))
}
</script>

<template>
  <SettingsGroup v-if="!onFrame" description="Screen settings appear on the wall frame, and each frame keeps its own." />

  <template v-else>
    <SettingsGroup title="Brightness" description="This screen only.">
      <SettingsRow label="Brightness" hint="System follows the frame's own setting.">
        <SegmentedControl
          v-model="brightnessMode"
          :options="[{ value: 'system', label: 'System' }, { value: 'custom', label: 'Custom' }]"
          label="Brightness"
        />
        <label v-if="brightness !== null" class="screen__slider">
          <input v-model.number="brightnessPercent" type="range" min="5" max="100" step="5" aria-label="Brightness level">
          <span>{{ brightnessPercent }}%</span>
        </label>
      </SettingsRow>
    </SettingsGroup>

    <SettingsGroup title="Sleep and dimming" description="This screen only.">
      <SettingsRow label="Sleep overnight" hint="The screen turns off completely and comes back on by itself." inline>
        <SegmentedControl v-model="scheduleEnabled" :options="ON_OFF" label="Sleep overnight" />
      </SettingsRow>
      <SettingsRow v-if="sleepAt" label="Schedule">
        <div class="screen__times">
          <label>Off at <input v-model="sleepAt" type="time"></label>
          <label>On at <input v-model="wakeAt" type="time"></label>
        </div>
      </SettingsRow>
      <SettingsRow label="Dim when untouched for" hint="A tap brings it back.">
        <SegmentedControl v-model="idleDimMinutes" :options="IDLE_OPTIONS" label="Dim when untouched" />
      </SettingsRow>
      <SettingsRow label="Dim while away" hint="Dims when they leave and wakes when they're back.">
        <SegmentedControl v-model="presenceEntity" :options="presenceOptions" label="Dim while away" />
      </SettingsRow>
    </SettingsGroup>

    <div class="screen__actions">
      <SettingsButton icon="moon" @click="screenAction('dim')">Dim now</SettingsButton>
      <SettingsButton icon="power" @click="screenAction('sleep')">Off until {{ formatClockTime(wakeAt) }}</SettingsButton>
    </div>
  </template>
</template>

<style scoped>
.screen__slider {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-size: var(--text-base);
  font-variant-numeric: tabular-nums;

  input {
    flex: 1;
    height: 2.75rem;
    accent-color: var(--control-accent);
  }
}

.screen__times {
  display: flex;
  gap: 1rem;

  label {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.3rem;
    font-size: var(--text-sm);
    color: var(--ink-60);
  }

  input {
    height: 3rem;
    padding: 0 0.9rem;
    border: none;
    border-radius: var(--radius-lg);
    background: var(--ink-10);
    font: inherit;
    font-size: var(--text-base);
    color: var(--ink-100);
    user-select: text;
  }
}

.screen__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.6rem;
}

@media (max-width: 30rem) {
  .screen__actions {
    grid-template-columns: 1fr;
  }
}
</style>
