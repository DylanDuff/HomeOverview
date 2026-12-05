<script setup lang="ts">
import type { PanelMode } from '~/stores/settings'
import { THEMES, type ThemeId } from '#shared/types/theme'
import { THEME_DETAILS } from '~/utils/themes'

// Settings page section: theme (household-wide), the background photo for
// themes that show one, and how the side panel opens (this screen only).
const { panelMode } = storeToRefs(useSettingsStore())

const themeStore = useThemeStore()
const { theme, details: themeDetails, backdrop } = storeToRefs(themeStore)
const THEME_OPTIONS = THEMES.map(id => ({ value: id, label: THEME_DETAILS[id].label }))
const selectedTheme = computed({
  get: () => theme.value,
  set: (id: ThemeId) => { themeStore.setTheme(id) },
})

const PANEL_OPTIONS: { value: PanelMode, label: string, hint: string }[] = [
  { value: 'overlay', label: 'Overlay', hint: 'Slides over the page. Smoothest on the frame.' },
  { value: 'resize', label: 'Resize', hint: 'The page narrows to make room.' },
]
const panelHint = computed(() => PANEL_OPTIONS.find(option => option.value === panelMode.value)?.hint)
</script>

<template>
  <SettingsGroup title="Theme" description="Shared by every screen in the house.">
    <SettingsRow label="Theme" :hint="themeDetails.hint">
      <SegmentedControl v-model="selectedTheme" :options="THEME_OPTIONS" label="Theme" wrap />
    </SettingsRow>
  </SettingsGroup>

  <!-- One set of photo settings, shown for any theme that draws the photo -->
  <SettingsBackdropPhoto v-if="backdrop === 'photo'" />

  <SettingsGroup title="Side panel" description="This screen only.">
    <SettingsRow label="Reveal" :hint="panelHint">
      <SegmentedControl v-model="panelMode" :options="PANEL_OPTIONS" label="Side panel reveal" />
    </SettingsRow>
  </SettingsGroup>
</template>
