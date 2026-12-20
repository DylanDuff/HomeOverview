// Per-device preferences (the wall frame keeps its own), saved in
// localStorage. Loaded in app.vue's onMounted so SSR and hydration use the
// defaults, whichever page the app starts on. Edited on /settings.

import { SETTINGS_STORAGE_KEY } from '#shared/utils/effects'
import { DEVICE_SETTINGS_DEFAULTS, validDeviceSettings, type DeviceSettings } from '#shared/utils/deviceSettings'

// The fields and their rules live in shared/utils/deviceSettings.ts, so the
// server checks what the frame reports and what agents send the same way
export type { PanelMode } from '#shared/utils/deviceSettings'

const KEYS = Object.keys(DEVICE_SETTINGS_DEFAULTS) as (keyof DeviceSettings)[]

export const useSettingsStore = defineStore('settings', () => {
  const settings = reactive<DeviceSettings>({ ...DEVICE_SETTINGS_DEFAULTS })

  // Takes the valid fields of `patch`, ignores the rest. Saved by the watch below
  function apply(patch: unknown, keys: readonly (keyof DeviceSettings)[] = KEYS) {
    Object.assign(settings, validDeviceSettings(patch, keys))
  }

  function load() {
    try {
      apply(JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? '{}'))
    }
    catch {
      // Unavailable or corrupt storage: keep defaults
    }
  }

  watch(settings, () => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings))
    }
    catch {
      // Not persisted this time; the setting still applies for this session
    }
  }, { deep: true })

  return {
    ...toRefs(settings),
    load,
    apply,
  }
})
