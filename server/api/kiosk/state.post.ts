import type { ScreenState } from '#shared/types/kiosk'

// The kiosk page reports its screen state here so agents (MCP home_context)
// and Home Assistant (MQTT) can see it.
// Body: { screen: 'awake' | 'dim' | 'off', brightness?: number | null }
const STATES: ScreenState[] = ['awake', 'dim', 'off']

export default defineEventHandler(async (event) => {
  const { screen, brightness = null } = await readBody<{ screen: ScreenState, brightness?: number | null }>(event)
  if (!STATES.includes(screen)) throw createError({ statusCode: 400, message: 'Unknown screen state' })
  if (brightness !== null && !(typeof brightness === 'number' && brightness >= 0 && brightness <= 1)) {
    throw createError({ statusCode: 400, message: 'brightness must be 0 to 1, or null' })
  }
  return setFrameStatus(screen, brightness)
})
