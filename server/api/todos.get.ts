import type { TodoList } from '#shared/types/home'

interface HaItemsResponse {
  service_response: { [entityId: string]: { items: HaTodoItem[] } }
}

// Initial load / manual refresh. Live changes arrive via /api/ha/stream.
export default defineEventHandler(async (): Promise<TodoList[]> => {
  const states = await haFetch<HaState[]>('/api/states')
  const todoStates = states.filter(s => s.entity_id.startsWith('todo.'))

  if (todoStates.length === 0) return []

  const { service_response } = await haFetch<HaItemsResponse>(
    '/api/services/todo/get_items?return_response',
    {
      method: 'POST',
      body: { entity_id: todoStates.map(s => s.entity_id) },
    },
  )

  return todoStates.map(s => ({
    entityId: s.entity_id,
    name: friendlyName(s),
    items: (service_response[s.entity_id]?.items ?? []).map(toTodoItem),
  }))
})
