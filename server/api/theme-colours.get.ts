import type { SavedThemeColours } from '#shared/utils/themeColours'

export default defineEventHandler(async (): Promise<SavedThemeColours> => await getThemeColours())
