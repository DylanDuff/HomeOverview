// Body: { entityId, brightness?, colorTempKelvin?, hue?, white? }
//   nothing          → toggle
//   brightness 0     → off
//   brightness 1–100 → on at that percentage
//   colorTempKelvin  → on at that white temperature
//   hue 0–360        → on at that colour, full saturation
//   white: true      → on in the white channel (lights with a "white" mode)
// Colour fields combine with brightness; at most one colour field per call.
interface LightCommand {
  entityId: string
  brightness?: number
  colorTempKelvin?: number
  hue?: number
  white?: boolean
}

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

export default defineEventHandler(async (event) => {
  const { entityId, brightness, colorTempKelvin, hue, white } = await readBody<LightCommand>(event)

  if (typeof entityId !== 'string' || !entityId.startsWith('light.')) {
    throw createError({ statusCode: 400, message: 'entityId must be a light' })
  }
  if ([colorTempKelvin, hue, white].filter(value => value !== undefined).length > 1) {
    throw createError({ statusCode: 400, message: 'Send one of colorTempKelvin, hue or white' })
  }

  const service = (name: string, extra: Record<string, unknown> = {}) =>
    haFetch(`/api/services/light/${name}`, { method: 'POST', body: { entity_id: entityId, ...extra } })

  const on: Record<string, unknown> = {}
  if (isNumber(brightness) && brightness > 0) on.brightness_pct = Math.min(100, Math.round(brightness))
  if (isNumber(colorTempKelvin)) on.color_temp_kelvin = Math.round(colorTempKelvin)
  if (isNumber(hue)) on.hs_color = [((hue % 360) + 360) % 360, 100]
  if (white === true) on.white = true

  if (Object.keys(on).length > 0) await service('turn_on', on)
  else if (isNumber(brightness)) await service('turn_off')
  else await service('toggle')

  return { ok: true }
})
