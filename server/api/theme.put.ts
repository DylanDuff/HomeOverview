import { isThemeId, THEMES, type ThemeId } from '#shared/types/theme'

// Body: { theme: ThemeId }. Every open dashboard switches via the live stream.
export default defineEventHandler(async (event): Promise<ThemeId> => {
  const body = await readBody<{ theme?: unknown }>(event)
  if (!isThemeId(body?.theme)) {
    throw createError({ statusCode: 400, message: `Theme must be one of: ${THEMES.join(', ')}` })
  }
  return await setTheme(body.theme)
})
