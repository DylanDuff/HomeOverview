export interface TodoItem {
  uid: string
  summary: string
  status: 'needs_action' | 'completed'
  description: string | null
  due: string | null
}

export interface TodoList {
  entityId: string
  name: string
  items: TodoItem[]
}

interface HaTodoState {
  entity_id: string
  state: string
  attributes: { friendly_name?: string }
}

interface HaItemsResponse {
  service_response: {
    [entityId: string]: {
      items: Array<{
        uid: string
        summary: string
        status: string
        description?: string
        due?: string
      }>
    }
  }
}

export default defineEventHandler(async (): Promise<TodoList[]> => {
  const states = await haFetch<HaTodoState[]>('/api/states')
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
    name: s.attributes.friendly_name ?? s.entity_id,
    items: (service_response[s.entity_id]?.items ?? []).map(item => ({
      uid: item.uid,
      summary: item.summary,
      status: item.status as TodoItem['status'],
      description: item.description ?? null,
      due: item.due ?? null,
    })),
  }))
})
