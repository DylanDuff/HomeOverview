import type { ThemeId } from '#shared/types/theme'

export default defineEventHandler(async (): Promise<ThemeId> => await getTheme())
