import type { SettingsButton } from '#shared/types/home'

// Body: { visible: boolean }. Every open dashboard follows via the live stream.
export default defineEventHandler(async (event): Promise<SettingsButton> => {
  const body = await readBody<{ visible?: unknown }>(event)
  if (typeof body?.visible !== 'boolean') {
    throw createError({ statusCode: 400, message: 'Expected { visible: boolean }' })
  }
  return await setSettingsButton(body.visible)
})
