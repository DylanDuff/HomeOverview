import { DEFAULT_THEME, isThemeId, type ThemeId } from '#shared/types/theme'

// The household's theme, shared by every device (like the news feeds).
// Stored in the `config` mount; changing it reaches every open dashboard
// over the live stream. Settings (PUT /api/theme) and Home Assistant (MQTT)
// both set it through here.

export async function getTheme(): Promise<ThemeId> {
  const saved = await useStorage('config').getItem<string>('theme')
  return isThemeId(saved) ? saved : DEFAULT_THEME
}

export async function setTheme(theme: ThemeId): Promise<ThemeId> {
  await useStorage('config').setItem('theme', theme)
  publishHomeUpdate({ kind: 'theme', theme })
  return theme
}
