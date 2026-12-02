<script setup lang="ts">
import type { PanelMode } from '~/stores/settings'
import { THEMES, type ThemeId } from '#shared/types/theme'
import { THEME_DETAILS } from '~/utils/themes'

// Opened by long-pressing the time in the header. Frame (kiosk) settings
// only show on the wall frame, since every setting here is per device.
const settings = useSettingsStore()
const { panelMode, isOpen, brightness, sleepAt, wakeAt, idleDimMinutes, presenceEntity, debugPanel } = storeToRefs(settings)
const { refreshAll } = useAppStore()
const { entries: presenceEntries } = storeToRefs(usePresenceStore())
const kiosk = useKiosk()

const PANEL_OPTIONS: { value: PanelMode, label: string, hint: string }[] = [
  { value: 'overlay', label: 'Overlay', hint: 'Slides over the page. Smoothest on the frame.' },
  { value: 'resize', label: 'Resize', hint: 'The page narrows to make room.' },
]
const panelHint = computed(() => PANEL_OPTIONS.find(option => option.value === panelMode.value)?.hint)

// ── Theme (household-wide: every dashboard switches) ────────────────
const themeStore = useThemeStore()
const { theme, details: themeDetails } = storeToRefs(themeStore)
const THEME_OPTIONS = THEMES.map(id => ({ value: id, label: THEME_DETAILS[id].label }))
const selectedTheme = computed({
  get: () => theme.value,
  set: (id: ThemeId) => { themeStore.setTheme(id) },
})

// ── Frame ───────────────────────────────────────────────────────────
const DEFAULT_BRIGHTNESS = 0.6
const DEFAULT_SLEEP_AT = '23:00'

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

// ── Actions ─────────────────────────────────────────────────────────
const REFRESH_FEEDBACK_MS = 1200
const refreshState = ref<'idle' | 'refreshing' | 'done'>('idle')

function refresh() {
  if (refreshState.value !== 'idle') return
  refreshAll()
  refreshState.value = 'refreshing'
  setTimeout(() => {
    refreshState.value = 'done'
    setTimeout(() => { refreshState.value = 'idle' }, REFRESH_FEEDBACK_MS)
  }, REFRESH_FEEDBACK_MS)
}

const refreshLabel = computed(() => ({ idle: 'Refresh data', refreshing: 'Refreshing…', done: 'Refreshed' })[refreshState.value])

function screenAction(action: 'dim' | 'sleep') {
  settings.close()
  if (action === 'dim') kiosk.bridge?.dim()
  else kiosk.bridge?.sleep(nextOccurrence(wakeAt.value))
}
</script>

<template>
  <Teleport to="body">
    <Transition name="settings">
      <div v-if="isOpen" class="settings" @click.self="settings.close()">
        <div class="settings__sheet" role="dialog" aria-label="Settings">
          <header class="settings__header">
            <h2 class="settings__title">Settings</h2>
            <button class="settings__close" aria-label="Close" @click="settings.close()">
              <AppIcon name="close" :size="22" />
            </button>
          </header>

          <section class="settings__row">
            <span class="settings__label">Theme</span>
            <SegmentedControl v-model="selectedTheme" :options="THEME_OPTIONS" label="Theme" />
            <span class="settings__hint">{{ themeDetails.hint }} Applies to every screen.</span>
          </section>

          <section class="settings__row">
            <span class="settings__label">Side panel reveal</span>
            <SegmentedControl v-model="panelMode" :options="PANEL_OPTIONS" label="Side panel reveal" />
            <span class="settings__hint">{{ panelHint }}</span>
          </section>

          <HomePanelSettings />

          <NewsFeedsSettings />

          <template v-if="kiosk.available">
            <h3 class="settings__group">Frame</h3>

            <section class="settings__row">
              <span class="settings__label">Brightness</span>
              <SegmentedControl
                v-model="brightnessMode"
                :options="[{ value: 'system', label: 'System' }, { value: 'custom', label: 'Custom' }]"
                label="Brightness"
              />
              <label v-if="brightness !== null" class="settings__slider">
                <input v-model.number="brightnessPercent" type="range" min="5" max="100" step="5" aria-label="Brightness level">
                <span>{{ brightnessPercent }}%</span>
              </label>
            </section>

            <section class="settings__row">
              <span class="settings__label">Sleep overnight</span>
              <SegmentedControl
                v-model="scheduleEnabled"
                :options="[{ value: 'off', label: 'Off' }, { value: 'on', label: 'On' }]"
                label="Sleep overnight"
              />
              <div v-if="sleepAt" class="settings__times">
                <label>Off at <input v-model="sleepAt" type="time"></label>
                <label>On at <input v-model="wakeAt" type="time"></label>
              </div>
              <span class="settings__hint">The screen turns off completely and comes back on by itself.</span>
            </section>

            <section class="settings__row">
              <span class="settings__label">Dim when untouched for</span>
              <SegmentedControl v-model="idleDimMinutes" :options="IDLE_OPTIONS" label="Dim when untouched" />
              <span class="settings__hint">A tap brings it back.</span>
            </section>

            <section class="settings__row">
              <span class="settings__label">Dim while away</span>
              <SegmentedControl v-model="presenceEntity" :options="presenceOptions" label="Dim while away" />
              <span class="settings__hint">Dims when they leave and wakes when they're back.</span>
            </section>

            <section class="settings__actions">
              <button class="settings__action" @click="screenAction('dim')">
                <AppIcon name="moon" :size="20" />
                Dim now
              </button>
              <button class="settings__action" @click="screenAction('sleep')">
                <AppIcon name="power" :size="20" />
                Off until {{ formatClockTime(wakeAt) }}
              </button>
              <button class="settings__action" @click="kiosk.bridge?.reload()">
                <AppIcon name="refresh" :size="20" />
                Reload page
              </button>
            </section>
          </template>
          <p v-else class="settings__hint">Screen settings appear on the wall frame.</p>

          <section class="settings__row">
            <span class="settings__label">Scene debug panel</span>
            <SegmentedControl
              v-model="debugPanel"
              :options="[{ value: false, label: 'Off' }, { value: true, label: 'On' }]"
              label="Scene debug panel"
            />
            <span class="settings__hint">Tune the sky: time of day, weather, moon.</span>
          </section>

          <section class="settings__row">
            <button class="settings__action" :disabled="refreshState !== 'idle'" @click="refresh">
              <AppIcon name="refresh" :size="20" :class="{ 'settings__spin': refreshState === 'refreshing' }" />
              {{ refreshLabel }}
            </button>
          </section>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.settings {
  position: fixed;
  inset: 0;
  z-index: 70;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  background: var(--scrim);
}

.settings__sheet {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  width: min(30rem, 100%);
  max-height: 100%;
  overflow-y: auto;
  padding: 1.5rem;
  border: 1px solid var(--surface-edge);
  border-radius: var(--radius-3xl);
  background: var(--surface);
  box-shadow: var(--shadow-overlay);
  font-family: var(--font-figtree);
  color: var(--ink-90);
}

.settings__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.settings__title {
  font-size: var(--text-2xl);
  font-weight: 500;
}

.settings__close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  border: none;
  border-radius: var(--radius-round);
  background: var(--ink-10);
  color: var(--ink-80);
  cursor: pointer;
}

.settings__row {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.settings__label {
  font-size: var(--text-sm);
  letter-spacing: 0.3px;
  color: var(--ink-60);
}

.settings__hint {
  font-size: var(--text-sm);
  color: var(--ink-50);
}


.settings__group {
  margin-top: 0.25rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--ink-10);
  font-size: var(--text-lg);
  font-weight: 500;
}

.settings__slider {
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

.settings__times {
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
    height: 2.75rem;
    padding: 0 0.75rem;
    border: none;
    border-radius: var(--radius-lg);
    background: var(--ink-10);
    font: inherit;
    font-size: var(--text-base);
    color: var(--ink-100);
    user-select: text;
  }
}

.settings__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.6rem;

  .settings__action:last-child {
    grid-column: span 2;
  }
}

.settings__action {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  height: 3rem;
  border: none;
  border-radius: var(--radius-pill);
  background: var(--ink-10);
  font: inherit;
  font-size: var(--text-base);
  color: var(--ink-90);
  cursor: pointer;

  &:disabled {
    cursor: default;
    color: var(--ink-60);
  }
}

.settings__spin {
  animation: settings-spin 0.8s linear infinite;
}

@keyframes settings-spin {
  to { transform: rotate(360deg); }
}

.settings-enter-active,
.settings-leave-active {
  transition: opacity 0.2s ease;

  .settings__sheet {
    transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
}

.settings-enter-from,
.settings-leave-to {
  opacity: 0;

  .settings__sheet {
    transform: translateY(12px) scale(0.98);
  }
}
</style>
