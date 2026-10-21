type TodoAction =
  | { action: 'add'; entityId: string; summary: string }
  | { action: 'complete'; entityId: string; summary: string }
  | { action: 'remove'; entityId: string; summary: string }

export default defineEventHandler(async (event) => {
  const body = await readBody<TodoAction>(event)

  if (body.action === 'add') {
    await haFetch('/api/services/todo/add_item', {
      method: 'POST',
      body: { entity_id: body.entityId, item: body.summary },
    })
  } else if (body.action === 'complete') {
    await haFetch('/api/services/todo/update_item', {
      method: 'POST',
      body: { entity_id: body.entityId, item: body.summary, status: 'completed' },
    })
  } else if (body.action === 'remove') {
    await haFetch('/api/services/todo/remove_item', {
      method: 'POST',
      body: { entity_id: body.entityId, item: body.summary },
    })
  }

  return { ok: true }
})
