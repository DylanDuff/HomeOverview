// Dashboard themes. The list drives the Settings picker and the Home
// Assistant select entity (MQTT), so a new theme only needs adding here, a
// [data-theme] block in app/assets/css/themes/ and an entry in
// app/utils/themes.ts. See docs/themes.md.
export const THEMES = ['default', 'paper'] as const

export type ThemeId = typeof THEMES[number]

export const DEFAULT_THEME: ThemeId = 'default'

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value)
}
