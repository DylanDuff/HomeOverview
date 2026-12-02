// Household-wide dashboard themes. The theme system (themeConfig.ts) and the
// MQTT bridge (Home Assistant select entity) both list options from THEMES.

export const THEMES = ['default', 'paper'] as const

export type ThemeId = typeof THEMES[number]

export function isThemeId(value: unknown): value is ThemeId {
  return THEMES.includes(value as ThemeId)
}
