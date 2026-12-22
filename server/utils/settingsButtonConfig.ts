import type { SettingsButton } from '#shared/types/home'

// Whether the dashboard shows its settings button, shared by every device
// (like the theme). Stored in the `config` mount; shown until hidden.

const STORAGE_KEY = 'settings-button-visible'

export async function getSettingsButton(): Promise<SettingsButton> {
  return { visible: await useStorage('config').getItem<boolean>(STORAGE_KEY) !== false }
}

export async function setSettingsButton(visible: boolean): Promise<SettingsButton> {
  await useStorage('config').setItem(STORAGE_KEY, visible)
  publishHomeUpdate({ kind: 'settingsButton', visible })
  return { visible }
}
