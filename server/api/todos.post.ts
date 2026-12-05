// `item` is the new item's summary for 'add', otherwise the item's uid.
// Matching by uid (HA accepts either) keeps duplicates like two "Milk"
// entries apart. `rename` is the new summary for 'rename'.
interface TodoAction {
  action: 'add' | 'complete' | 'rename' | 'remove'
  entityId: string
  item: string
  rename?: string
}

const SERVICES: Record<TodoAction['action'], { service: string, extra?: Record<string, string> }> = {
  add: { service: 'add_item' },
  complete: { service: 'update_item', extra: { status: 'completed' } },
  rename: { service: 'update_item' },
  remove: { service: 'remove_item' },
}

export default defineEventHandler(async (event) => {
  const { action, entityId, item, rename } = await readBody<TodoAction>(event)
  const target = SERVICES[action]
  const summary = rename?.trim()
  if (!target || !entityId || !item || (action === 'rename' && !summary)) throw createError({ statusCode: 400, statusMessage: 'Invalid todo action' })

  await haFetch(`/api/services/todo/${target.service}`, {
    method: 'POST',
    body: { entity_id: entityId, item, ...target.extra, ...(action === 'rename' && { rename: summary }) },
  })

  return { ok: true }
})
