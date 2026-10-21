import type { TodoList, TodoItem } from '#shared/types/home'

export type { TodoList, TodoItem }

export const useTodosStore = defineStore('todos', () => {
  const app = useAppStore()
  const request = useFetch<TodoList[]>(() => `/api/todos?_v=${app.bust}`)
  const { data: lists, status } = request

  function updateLists(entityId: string, transform: (list: TodoList) => TodoList) {
    if (!lists.value) return
    lists.value = lists.value.map(l => l.entityId === entityId ? transform(l) : l)
  }

  async function addItem(entityId: string, summary: string) {
    updateLists(entityId, l => ({
      ...l,
      items: [...l.items, { uid: `temp-${Date.now()}`, summary, status: 'needs_action' as const, description: null, due: null }],
    }))
    await $fetch('/api/todos', { method: 'POST', body: { action: 'add', entityId, summary } })
    const fresh = await $fetch<TodoList[]>('/api/todos')
    lists.value = fresh
  }

  async function completeItem(entityId: string, uid: string) {
    const item = lists.value?.find(l => l.entityId === entityId)?.items.find(i => i.uid === uid)
    if (!item) return
    updateLists(entityId, l => ({
      ...l,
      items: l.items.map(i => i.uid === uid ? { ...i, status: 'completed' as const } : i),
    }))
    await $fetch('/api/todos', { method: 'POST', body: { action: 'complete', entityId, summary: item.summary } })
  }

  async function removeItem(entityId: string, uid: string) {
    const item = lists.value?.find(l => l.entityId === entityId)?.items.find(i => i.uid === uid)
    if (!item) return
    updateLists(entityId, l => ({ ...l, items: l.items.filter(i => i.uid !== uid) }))
    await $fetch('/api/todos', { method: 'POST', body: { action: 'remove', entityId, summary: item.summary } })
  }

  function applyList(list: TodoList) {
    lists.value = upsertBy(lists.value, list, 'entityId')
  }

  return {
    // Awaited once in app.vue so SSR renders with data (see there)
    ready: () => request,
    // Live updates from /api/ha/stream (plugins/haLive.client.ts)
    applyList,
    lists,
    pending: computed(() => status.value === 'pending'),
    addItem,
    completeItem,
    removeItem,
  }
})
