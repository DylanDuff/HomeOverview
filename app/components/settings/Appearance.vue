<script setup lang="ts">
import type { PanelMode } from '~/stores/settings'
import type { EffectsMode } from '#shared/utils/effects'
import { THEMES, type ThemeId } from '#shared/types/theme'
import { THEME_DETAILS } from '~/utils/themes'

// Settings page section: theme (household-wide), the background photo for
// themes that show one, whether the dashboard shows its settings button
// (household-wide too), and how the side panel opens and how much it
// renders (this screen only).
const { panelMode, effects } = storeToRefs(useSettingsStore())

const themeStore = useThemeStore()
const { theme, details: themeDetails, backdrop } = storeToRefs(themeStore)
const THEME_OPTIONS = THEMES.map(id => ({ value: id, label: THEME_DETAILS[id].label }))
const selectedTheme = computed({
  get: () => theme.value,
  set: (id: ThemeId) => { themeStore.setTheme(id) },
})

const settingsButton = useSettingsButtonStore()
const settingsButtonVisible = computed({
  get: () => settingsButton.visible,
  set: (visible: boolean) => { settingsButton.setVisible(visible) },
})
const SETTINGS_BUTTON_OPTIONS = [{ value: true, label: 'Show' }, { value: false, label: 'Hide' }]

const PANEL_OPTIONS: { value: PanelMode, label: string, hint: string }[] = [
  { value: 'overlay', label: 'Overlay', hint: 'Slides over the page. Smoothest on the frame.' },
  { value: 'resize', label: 'Resize', hint: 'The page narrows to make room.' },
]
const EFFECTS_OPTIONS: { value: EffectsMode, label: string, hint: string }[] = [
  { value: 'off', label: 'Off', hint: 'Every effect, including frosted glass and moving snow and lights on the wall frame.' },
  { value: 'auto', label: 'Auto', hint: 'Frosted glass and moving snow and lights everywhere except the wall frame.' },
  { value: 'fast', label: 'Fast', hint: 'Plain tints instead of frosted glass, and still snow and lights. Lightest on the GPU.' },
]

// The hint for whichever option is selected
function hintFor<T>(options: { value: T, hint: string }[], value: T) {
  return options.find(option => option.value === value)?.hint
}
const panelHint = computed(() => hintFor(PANEL_OPTIONS, panelMode.value))
const effectsHint = computed(() => hintFor(EFFECTS_OPTIONS, effects.value))
</script>

<template>
  <SettingsGroup title="Theme" description="Shared by every screen in the house.">
    <SettingsRow label="Theme" :hint="themeDetails.hint">
      <SegmentedControl v-model="selectedTheme" :options="THEME_OPTIONS" label="Theme" wrap />
    </SettingsRow>
  </SettingsGroup>

  <!-- For any theme with colours of its own to change -->
  <SettingsThemeColours />

  <!-- One set of photo settings, shown for any theme that draws the photo -->
  <SettingsBackdropPhoto v-if="backdrop === 'photo'" />

  <SettingsGroup title="Home screen" description="Shared by every screen in the house.">
    <SettingsRow
      label="Settings button"
      hint="While it's hidden, get back here from the side panel: scroll down its Home page and tap Open settings."
      inline
    >
      <SegmentedControl v-model="settingsButtonVisible" :options="SETTINGS_BUTTON_OPTIONS" label="Settings button" />
    </SettingsRow>
  </SettingsGroup>

  <SettingsGroup title="Side panel" description="This screen only.">
    <SettingsRow label="Reveal" :hint="panelHint">
      <SegmentedControl v-model="panelMode" :options="PANEL_OPTIONS" label="Side panel reveal" />
    </SettingsRow>
  </SettingsGroup>

  <SettingsGroup title="Performance" description="This screen only.">
    <SettingsRow label="Performance mode" :hint="effectsHint">
      <SegmentedControl v-model="effects" :options="EFFECTS_OPTIONS" label="Performance mode" />
    </SettingsRow>
  </SettingsGroup>
</template>
