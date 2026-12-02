import { type ThemeId, isThemeId } from '#shared/types/theme'

// The household's theme, shared by every device. Stored via Nitro storage
// (the `config` mount); changing it updates open dashboards and Home
// Assistant (MQTT) over the live stream.

const DEFAULT_THEME: ThemeId = 'default'

export async function getTheme(): Promise<ThemeId> {
  const saved = await useStorage('config').getItem('theme')
  return isThemeId(saved) ? saved : DEFAULT_THEME
}

export async function setTheme(theme: ThemeId): Promise<ThemeId> {
  await useStorage('config').setItem('theme', theme)
  publishHomeUpdate({ kind: 'theme', theme })
  return theme
}
