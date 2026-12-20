import type { FetchError } from 'ofetch'
import type { TodoItem, TodoList, TodoSupports } from '#shared/types/home'

// Home Assistant to-do writes, shared by POST /api/todos (the Lists page)
// and the MCP tools. Items are addressed by uid wherever HA allows it, so
// duplicates like two "Milk" entries stay apart.

export type TodoService = 'add_item' | 'update_item' | 'remove_item' | 'remove_completed_items'

// The fields an item can carry besides its summary. null clears one.
export interface TodoFields {
  due?: string | null
  description?: string | null
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

// HA's 400s carry a readable reason ("does not support setting field
// 'due_date'"); surface it instead of ofetch's bare status line.
export async function callTodoService(service: TodoService, entityId: string, fields: Record<string, unknown> = {}): Promise<void> {
  try {
    await haFetch(`/api/services/todo/${service}`, { method: 'POST', body: { entity_id: entityId, ...fields } })
  } catch (error) {
    const reason = (error as FetchError).data?.message
    throw createError({
      statusCode: (error as FetchError).statusCode ?? 502,
      statusMessage: 'Home Assistant refused the to-do change',
      message: reason ?? (error as Error).message,
    })
  }
}

// Due as HA's service fields: YYYY-MM-DD is a date, anything else a date
// and time (ISO 8601). null or '' clears it.
function dueFields(due: string | null): Record<string, string | null> {
  if (!due) return { due_date: null }
  return DATE_ONLY.test(due) ? { due_date: due } : { due_datetime: due }
}

function supportsField(supports: TodoSupports, field: keyof TodoFields, value: string | null): boolean {
  if (field === 'description') return supports.description
  // Clearing goes through due_date, so either kind of due support allows it
  if (!value) return supports.dueDate || supports.dueTime
  return DATE_ONLY.test(value) ? supports.dueDate : supports.dueTime
}

// The HA service fields for `fields` on `list`, plus the names of those the
// list's integration can't store (the Shopping list stores neither).
export function todoFields(list: TodoList, fields: TodoFields): { body: Record<string, string | null>, unsupported: string[] } {
  const body: Record<string, string | null> = {}
  const unsupported: string[] = []
  for (const field of ['due', 'description'] as const) {
    const value = fields[field]
    if (value === undefined) continue
    if (!supportsField(list.supports, field, value)) {
      unsupported.push(field)
      continue
    }
    Object.assign(body, field === 'due' ? dueFields(value) : { description: value || null })
  }
  return { body, unsupported }
}

// An item by uid, else by its text (case-insensitive). When several share
// the text, open items win; still ambiguous returns the candidates.
export function findTodoItem(list: TodoList, reference: string): TodoItem | TodoItem[] | null {
  const byUid = list.items.find(item => item.uid === reference)
  if (byUid) return byUid
  const wanted = reference.trim().toLowerCase()
  const matches = list.items.filter(item => item.summary.trim().toLowerCase() === wanted)
  const open = matches.filter(item => item.status === 'needs_action')
  const candidates = open.length ? open : matches
  if (candidates.length === 0) return null
  return candidates.length === 1 ? candidates[0]! : candidates
}
