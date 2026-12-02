import { PANEL_DOMAINS, domainOf } from '#shared/utils/devices'

// Body: entity ids in display order (DELETE resets to the default).
// Ids only need the right shape and a supported domain: an entity that's
// offline (or gone) right now just doesn't render.
const ENTITY_ID = /^[a-z0-9_]+\.[a-z0-9_]+$/

export default defineEventHandler(async (event): Promise<string[]> => {
  const body = await readBody<unknown>(event)
  if (!Array.isArray(body)) throw createError({ statusCode: 400, message: 'Expected a list of entity ids' })
  if (body.length > MAX_PANEL_ENTITIES) throw createError({ statusCode: 400, message: `At most ${MAX_PANEL_ENTITIES} entities` })

  const entities: string[] = []
  for (const entityId of body) {
    if (typeof entityId !== 'string' || !ENTITY_ID.test(entityId) || !PANEL_DOMAINS.includes(domainOf(entityId))) {
      throw createError({ statusCode: 400, message: `${String(entityId)} can't go on the panel` })
    }
    if (!entities.includes(entityId)) entities.push(entityId)
  }
  return await savePanelEntities(entities)
})
