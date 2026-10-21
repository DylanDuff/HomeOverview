// Per-device preferences (the wall frame keeps its own), saved in
// localStorage. Loaded after mount so SSR and hydration use the defaults.

export type PanelMode = 'overlay' | 'resize'

export interface Settings {
  // overlay: panel slides in over the page; only a transform animates
  // resize:  page content narrows in step (animates layout; heavier)
  panelMode: PanelMode
  // Side panel stays open between visits until dismissed
  panelOpen: boolean
  // Kiosk only (plugins/kiosk.client.ts):
  // Screen brightness 0–1; null follows the system setting
  brightness: number | null
  // Nightly screen off/on, "HH:MM" local time; sleepAt null = no schedule
  sleepAt: string | null
  wakeAt: string
  // Dim after this many minutes without a touch; 0 = never
  idleDimMinutes: number
  // Dim while this person/sensor isn't present, wake when they are; null = off
  presenceEntity: string | null
  // Tweakpane panel for tuning the sky scene (time, weather, moon)
  debugPanel: boolean
}

const DEFAULTS: Settings = {
  panelMode: 'resize',
  panelOpen: false,
  brightness: null,
  sleepAt: null,
  wakeAt: '06:30',
  idleDimMinutes: 0,
  presenceEntity: null,
  debugPanel: false,
}

const STORAGE_KEY = 'home-overview:settings'
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

// Keep only values that are valid for each field, so bad storage can't break the page
const VALID: { [K in keyof Settings]: (value: unknown) => boolean } = {
  panelMode: value => value === 'overlay' || value === 'resize',
  panelOpen: value => typeof value === 'boolean',
  brightness: value => value === null || (typeof value === 'number' && value >= 0 && value <= 1),
  sleepAt: value => value === null || (typeof value === 'string' && TIME_RE.test(value)),
  wakeAt: value => typeof value === 'string' && TIME_RE.test(value),
  idleDimMinutes: value => typeof value === 'number' && value >= 0,
  presenceEntity: value => value === null || typeof value === 'string',
  debugPanel: value => typeof value === 'boolean',
}

export const useSettingsStore = defineStore('settings', () => {
  const settings = reactive<Settings>({ ...DEFAULTS })
  const isOpen = ref(false)

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Record<keyof Settings, unknown>>
      for (const key of Object.keys(DEFAULTS) as (keyof Settings)[]) {
        if (key in saved && VALID[key](saved[key])) Object.assign(settings, { [key]: saved[key] })
      }
    }
    catch {
      // Unavailable or corrupt storage: keep defaults
    }
  }

  watch(settings, () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    }
    catch {
      // Not persisted this time; the setting still applies for this session
    }
  }, { deep: true })

  return {
    ...toRefs(settings),
    isOpen,
    load,
    open: () => { isOpen.value = true },
    close: () => { isOpen.value = false },
  }
})
