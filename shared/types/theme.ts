// Dashboard themes. The list drives the Settings picker and the Home
// Assistant select entity (MQTT), so a new theme only needs adding here, a
// [data-theme] block in app/assets/css/themes/ and an entry in
// app/utils/themes.ts. See docs/themes.md.
export const THEMES = ['default', 'ink', 'paper', 'linen', 'night', 'bauhaus', 'gallery', 'christmas', 'hud'] as const

export type ThemeId = typeof THEMES[number]

export const DEFAULT_THEME: ThemeId = 'default'

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value)
}

// What a theme draws behind the dashboard. Shared because the server needs
// it too: it only rotates background photos while a 'photo' theme is on.
//   sky   the animated WebGL sky
//   photo the household's background photo (docs/backdrop.md)
//   none  flat --page-bg (plus any texture the theme's CSS adds)
export type ThemeBackdrop = 'sky' | 'photo' | 'none'

const THEME_BACKDROPS: Record<ThemeId, ThemeBackdrop> = {
  default: 'sky',
  ink: 'none',
  paper: 'none',
  linen: 'none',
  night: 'none',
  bauhaus: 'none',
  gallery: 'photo',
  christmas: 'none',
  hud: 'none',
}

export function themeBackdrop(theme: ThemeId): ThemeBackdrop {
  return THEME_BACKDROPS[theme]
}
