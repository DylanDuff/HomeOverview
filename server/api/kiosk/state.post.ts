import type { ScreenState } from '#shared/types/kiosk'

// The kiosk page reports its screen state here so agents can see it
// (MCP home_context). Body: { screen: 'awake' | 'dim' | 'off' }
const STATES: ScreenState[] = ['awake', 'dim', 'off']

export default defineEventHandler(async (event) => {
  const { screen } = await readBody<{ screen: ScreenState }>(event)
  if (!STATES.includes(screen)) throw createError({ statusCode: 400, message: 'Unknown screen state' })
  return setFrameStatus(screen)
})
