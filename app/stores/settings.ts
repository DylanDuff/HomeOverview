// Per-device preferences (the wall frame keeps its own), saved in
// localStorage. Loaded after mount so SSR and hydration use the defaults.

export type PanelMode = 'overlay' | 'resize'

interface SavedSettings {
  panelMode?: PanelMode
  panelOpen?: boolean
}

const STORAGE_KEY = 'home-overview:settings'
const PANEL_MODES: PanelMode[] = ['overlay', 'resize']

export const useSettingsStore = defineStore('settings', () => {
  // overlay: panel slides in over the page; only a transform animates
  // resize:  page content narrows in step (animates layout; heavier)
  const panelMode = ref<PanelMode>('resize')
  // Side panel stays open between visits until dismissed
  const panelOpen = ref(false)
  const isOpen = ref(false)

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as SavedSettings
      if (saved.panelMode && PANEL_MODES.includes(saved.panelMode)) panelMode.value = saved.panelMode
      if (typeof saved.panelOpen === 'boolean') panelOpen.value = saved.panelOpen
    }
    catch {
      // Unavailable or corrupt storage: keep defaults
    }
  }

  watch([panelMode, panelOpen], () => {
    try {
      const saved: SavedSettings = { panelMode: panelMode.value, panelOpen: panelOpen.value }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
    }
    catch {
      // Not persisted this time; the setting still applies for this session
    }
  })

  return {
    panelMode,
    panelOpen,
    isOpen,
    load,
    open: () => { isOpen.value = true },
    close: () => { isOpen.value = false },
  }
})
