import { DEFAULT_THEME, isThemeId, type ThemeId } from '#shared/types/theme'

// The household's theme, shared by every device (like the news feeds).
// Stored in the `config` mount; changing it reaches every open dashboard
// over the live stream. Settings (PUT /api/theme) and Home Assistant (MQTT)
// both set it through here.

const KEY = 'theme-id'

// Before 'theme-id', the value lived under 'theme', and the theme now called
// Ink was 'paper'. Read once, renamed, and moved, so a later 'paper' id can
// mean a different theme without picking up old saves.
const LEGACY_KEY = 'theme'
const LEGACY_IDS: Record<string, ThemeId> = { paper: 'ink' }

async function migrateLegacyTheme(): Promise<string | null> {
  const storage = useStorage('config')
  const legacy = await storage.getItem<string>(LEGACY_KEY)
  if (legacy === null) {
    return null
  }
  const theme = LEGACY_IDS[legacy] ?? legacy
  await storage.setItem(KEY, theme)
  await storage.removeItem(LEGACY_KEY)
  return theme
}

export async function getTheme(): Promise<ThemeId> {
  const saved = await useStorage('config').getItem<string>(KEY) ?? await migrateLegacyTheme()
  return isThemeId(saved) ? saved : DEFAULT_THEME
}

export async function setTheme(theme: ThemeId): Promise<ThemeId> {
  await useStorage('config').setItem(KEY, theme)
  publishHomeUpdate({ kind: 'theme', theme })
  // Topic photos only rotate while a photo theme is on
  restartBackdrop().catch(() => {})
  return theme
}
