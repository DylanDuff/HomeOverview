import type { ScreenState } from '#shared/types/kiosk'
import { FRAME_SETTING_KEYS, validDeviceSettings, type FrameSettings } from '#shared/utils/deviceSettings'

// The kiosk page reports its screen state and settings here so agents (MCP
// home_context, settings_context) and Home Assistant (MQTT) can see them.
// Body: { screen: 'awake' | 'dim' | 'off', brightness?: number | null,
//   settings?: FrameSettings }
const STATES: ScreenState[] = ['awake', 'dim', 'off']

export default defineEventHandler(async (event) => {
  const { screen, brightness = null, settings } = await readBody<{ screen: ScreenState, brightness?: number | null, settings?: unknown }>(event)
  if (!STATES.includes(screen)) throw createError({ statusCode: 400, message: 'Unknown screen state' })
  if (brightness !== null && !(typeof brightness === 'number' && brightness >= 0 && brightness <= 1)) {
    throw createError({ statusCode: 400, message: 'brightness must be 0 to 1, or null' })
  }
  // Only a complete, valid set counts; an older frame sends none
  const valid = validDeviceSettings(settings, FRAME_SETTING_KEYS)
  const complete = FRAME_SETTING_KEYS.every(key => key in valid)
  return setFrameStatus(screen, brightness, complete ? valid as FrameSettings : null)
})
