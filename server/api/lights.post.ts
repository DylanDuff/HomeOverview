// Body: { entityId, brightness? }
//   no brightness → toggle
//   brightness 0  → off
//   1–100         → on at that percentage
export default defineEventHandler(async (event) => {
  const { entityId, brightness } = await readBody<{ entityId: string, brightness?: number }>(event)

  if (typeof entityId !== 'string' || !entityId.startsWith('light.')) {
    throw createError({ statusCode: 400, message: 'entityId must be a light' })
  }

  if (brightness === undefined) {
    await haFetch('/api/services/light/toggle', { method: 'POST', body: { entity_id: entityId } })
  } else if (brightness <= 0) {
    await haFetch('/api/services/light/turn_off', { method: 'POST', body: { entity_id: entityId } })
  } else {
    await haFetch('/api/services/light/turn_on', {
      method: 'POST',
      body: { entity_id: entityId, brightness_pct: Math.min(100, Math.round(brightness)) },
    })
  }

  return { ok: true }
})
