import type { DeviceAction } from '#shared/types/home'
import { DEVICE_ACTIONS, domainOf, isDeviceDomain } from '#shared/utils/devices'

// Body: { entityId, action, value? }
//   value: target temperature for set_temperature, hvac mode for set_hvac_mode
// turn_on on a climate device picks cool or heat itself (tapHvacMode).
// Each domain only accepts its own actions (DEVICE_ACTIONS).
export default defineEventHandler(async (event) => {
  const { entityId, action, value } = await readBody<{ entityId: string, action: DeviceAction, value?: number | string }>(event)

  const domain = typeof entityId === 'string' ? domainOf(entityId) : ''
  if (!isDeviceDomain(domain)) throw createError({ statusCode: 400, message: 'entityId must be a panel device' })
  if (!DEVICE_ACTIONS[domain].includes(action)) throw createError({ statusCode: 400, message: `${domain} can't ${action}` })

  const body: Record<string, unknown> = { entity_id: entityId }
  if (action === 'set_temperature') {
    if (typeof value !== 'number' || !Number.isFinite(value)) throw createError({ statusCode: 400, message: 'value must be a temperature' })
    body.temperature = value
  }
  else if (action === 'set_hvac_mode') {
    if (typeof value !== 'string' || !/^[a-z_]+$/.test(value)) throw createError({ statusCode: 400, message: 'value must be an hvac mode' })
    body.hvac_mode = value
  }

  const tapMode = domain === 'climate' && action === 'turn_on' ? await tapHvacMode(entityId) : null
  if (tapMode) body.hvac_mode = tapMode

  await haFetch(`/api/services/${domain}/${tapMode ? 'set_hvac_mode' : action}`, { method: 'POST', body })
  return { ok: true }
})
