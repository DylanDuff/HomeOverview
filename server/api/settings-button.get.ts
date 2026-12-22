import type { SettingsButton } from '#shared/types/home'

// Whether the dashboard shows its settings button
export default defineEventHandler(async (): Promise<SettingsButton> => await getSettingsButton())
