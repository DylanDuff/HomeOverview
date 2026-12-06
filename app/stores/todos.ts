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

  function findItem(entityId: string, uid: string) {
    return lists.value?.find(l => l.entityId === entityId)?.items.find(i => i.uid === uid)
  }

  // Optimistic edit, then the HA call, then a re-read so the list converges
  // (real uids for new items, a rollback if the call failed) even when the
  // live stream is down. Normally the stream has already delivered it.
  async function change(entityId: string, optimistic: (list: TodoList) => TodoList, action: 'add' | 'complete' | 'rename' | 'remove', item: string, rename?: string) {
    updateLists(entityId, optimistic)
    try {
      await $fetch('/api/todos', { method: 'POST', body: { action, entityId, item, rename } })
    } finally {
      lists.value = await $fetch<TodoList[]>('/api/todos')
    }
  }

  function addItem(entityId: string, summary: string) {
    const draft = { uid: `temp-${Date.now()}`, summary, status: 'needs_action' as const, description: null, due: null }
    return change(entityId, l => ({ ...l, items: [...l.items, draft] }), 'add', summary)
  }

  async function completeItem(entityId: string, uid: string) {
    if (!findItem(entityId, uid)) return
    const complete = (i: TodoItem) => i.uid === uid ? { ...i, status: 'completed' as const } : i
    return change(entityId, l => ({ ...l, items: l.items.map(complete) }), 'complete', uid)
  }

  async function renameItem(entityId: string, uid: string, summary: string) {
    if (!findItem(entityId, uid)) return
    const rename = (i: TodoItem) => i.uid === uid ? { ...i, summary } : i
    return change(entityId, l => ({ ...l, items: l.items.map(rename) }), 'rename', uid, summary)
  }

  async function removeItem(entityId: string, uid: string) {
    if (!findItem(entityId, uid)) return
    return change(entityId, l => ({ ...l, items: l.items.filter(i => i.uid !== uid) }), 'remove', uid)
  }

  function applyList(list: TodoList) {
    lists.value = upsertBy(lists.value, list, 'entityId')
  }

  return {
    // Awaited once in app.vue so SSR renders with data (see there)
    ready: () => request,
    // Live updates from /api/ha/stream (plugins/haLive.client.ts)
    applyList,
    // Pull to refresh (the route always reads Home Assistant)
    refresh: () => fetchFresh(lists, '/api/todos'),
    lists,
    pending: computed(() => status.value === 'pending'),
    addItem,
    completeItem,
    renameItem,
    removeItem,
  }
})
