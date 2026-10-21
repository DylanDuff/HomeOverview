export default defineEventHandler(async (event) => {
  const { entityId } = await readBody<{ entityId: string }>(event)

  await haFetch('/api/services/light/toggle', {
    method: 'POST',
    body: { entity_id: entityId },
  })

  return { ok: true }
})
