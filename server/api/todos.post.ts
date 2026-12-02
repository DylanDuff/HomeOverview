// `item` is the new item's summary for 'add', otherwise the item's uid.
// Matching by uid (HA accepts either) keeps duplicates like two "Milk"
// entries apart.
interface TodoAction {
  action: 'add' | 'complete' | 'remove'
  entityId: string
  item: string
}

const SERVICES: Record<TodoAction['action'], { service: string, extra?: Record<string, string> }> = {
  add: { service: 'add_item' },
  complete: { service: 'update_item', extra: { status: 'completed' } },
  remove: { service: 'remove_item' },
}

export default defineEventHandler(async (event) => {
  const { action, entityId, item } = await readBody<TodoAction>(event)
  const target = SERVICES[action]
  if (!target || !entityId || !item) throw createError({ statusCode: 400, statusMessage: 'Invalid todo action' })

  await haFetch(`/api/services/todo/${target.service}`, {
    method: 'POST',
    body: { entity_id: entityId, item, ...target.extra },
  })

  return { ok: true }
})
