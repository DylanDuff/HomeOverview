import { isThemeId, type ThemeId } from '#shared/types/theme'
import { isHexColour, themeColourOptions, type ColourSet, type SavedThemeColours } from '#shared/utils/themeColours'

// Body: { theme: ThemeId, colours: { [slot]: '#rrggbb' } }, the theme's
// colours; slots left out go back to the default. Returns every theme's.
export default defineEventHandler(async (event): Promise<SavedThemeColours> => {
  const body = await readBody<{ theme?: unknown, colours?: unknown }>(event)
  const options = isThemeId(body?.theme) ? themeColourOptions(body.theme) : null
  if (!options || typeof body.colours !== 'object' || body.colours === null) {
    throw createError({ statusCode: 400, message: 'Expected { theme, colours } for a theme that has its own colours' })
  }
  const slots = options.slots.map(slot => slot.key)
  for (const [key, value] of Object.entries(body.colours)) {
    if (!slots.includes(key)) throw createError({ statusCode: 400, message: `Unknown colour "${key}". Expected: ${slots.join(', ')}` })
    if (!isHexColour(value)) throw createError({ statusCode: 400, message: `${key} must be a #rrggbb colour` })
  }
  return await setThemeColours(body.theme as ThemeId, body.colours as ColourSet)
})
