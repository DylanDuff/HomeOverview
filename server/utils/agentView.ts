import { z } from 'zod'
import { AGENT_SECTIONS } from '#shared/types/agentView'
import type { AgentNode, AgentView, AgentViewEvent, PublishedAgentView } from '#shared/types/agentView'
import type { CalendarEvent, Light, TodoList } from '#shared/types/home'
import { isThemeId } from '#shared/types/theme'
import { agentData, bindingPaths, fillBindings, findLight, findList, readPath, replySource } from '#shared/utils/agentData'
import type { AgentData, AgentForecastEntry } from '#shared/utils/agentData'
import { isSidePageKey } from '#shared/utils/sidePages'
import { SOLAR_ICONS } from '../../app/utils/solarIcons'

// Views agents compose over MCP (set_view): validated against the catalogue
// here, stored in the `agent` mount next to the summary, and pushed live
// as a { kind: 'view' } HomeUpdate. Docs: docs/agent-ui.md.

// Keep a view cheap to render on the frame
const MAX_NODES = 120
const MAX_DEPTH = 8
const MAX_TEXT = 240
const MAX_ROWS = 30
// The view's own data (update_view_data), serialised
const MAX_DATA_BYTES = 32_000

// The household's (same as the MCP server's general_context)
const TIMEZONE = 'Australia/Sydney'

const space = z.enum(['none', 'xs', 'sm', 'md', 'lg', 'xl'])
const textSize = z.enum(['sm', 'md', 'lg', 'xl', 'display'])
const tone = z.enum(['ink', 'soft', 'faint', 'accent', 'warm', 'danger'])
const shortText = z.string().max(MAX_TEXT)

const base = {
  id: z.string().max(40).optional(),
  when: z.object({
    bind: z.string(),
    op: z.enum(['truthy', 'falsy', 'eq', 'ne', 'gt', 'lt']),
    value: z.union([z.string(), z.number(), z.boolean()]).optional(),
  }).optional(),
  span: z.number().int().min(1).max(6).optional(),
  from: z.string().optional(),
  until: z.string().optional(),
}

const action = z.discriminatedUnion('type', [
  z.object({ type: z.literal('toggleLight'), entityId: z.string() }),
  z.object({ type: z.literal('addTodo'), list: z.string(), text: shortText }),
  z.object({ type: z.literal('setTheme'), theme: z.string() }),
  z.object({ type: z.literal('openPanel'), page: z.string() }),
  z.object({ type: z.literal('reply'), value: z.string().max(80) }),
])

// Inline rows, or { bind: 'data.…' } to read them from the view's data
const bound = <T extends z.ZodType>(item: T) => z.union([z.array(item).max(MAX_ROWS), z.object({ bind: z.string() })])
const listItem = z.object({ title: shortText, detail: shortText.optional(), meta: z.string().max(40).optional(), icon: z.string().optional() })
const timelineItem = z.object({ time: z.string().max(40).optional(), title: shortText, detail: shortText.optional(), state: z.enum(['done', 'current', 'upcoming']).optional() })
const chartPoint = z.object({ label: z.string().max(20), value: z.number() })

const node: z.ZodType<AgentNode> = z.lazy(() => z.discriminatedUnion('type', [
  z.object({ ...base, type: z.literal('stack'), direction: z.enum(['row', 'column']).optional(), gap: space.optional(), align: z.enum(['start', 'center', 'end', 'stretch']).optional(), justify: z.enum(['start', 'center', 'end', 'between']).optional(), wrap: z.boolean().optional(), children: z.array(node) }),
  z.object({ ...base, type: z.literal('grid'), columns: z.number().int().min(1).max(6), gap: space.optional(), children: z.array(node) }),
  z.object({ ...base, type: z.literal('card'), surface: z.enum(['none', 'glass', 'tile', 'warm', 'accent']).optional(), padding: space.optional(), children: z.array(node) }),
  z.object({ ...base, type: z.literal('divider') }),
  z.object({ ...base, type: z.literal('heading'), text: shortText, level: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(), tone: tone.optional() }),
  z.object({ ...base, type: z.literal('text'), text: shortText, size: textSize.optional(), tone: tone.optional(), weight: z.enum(['regular', 'medium', 'bold']).optional(), display: z.boolean().optional() }),
  z.object({ ...base, type: z.literal('icon'), name: z.string(), bold: z.boolean().optional(), size: textSize.optional(), tone: tone.optional() }),
  z.object({ ...base, type: z.literal('stat'), label: shortText, value: shortText, unit: z.string().max(12).optional(), icon: z.string().optional() }),
  z.object({ ...base, type: z.literal('badge'), text: z.string().max(40), tone: tone.optional() }),
  z.object({ ...base, type: z.literal('clock'), show: z.enum(['time', 'date', 'both']).optional(), size: textSize.optional() }),
  z.object({ ...base, type: z.literal('light'), entityId: z.string(), label: z.string().max(40).optional() }),
  z.object({ ...base, type: z.literal('todoList'), list: z.string(), limit: z.number().int().min(1).max(20).optional(), title: z.string().max(40).optional() }),
  z.object({ ...base, type: z.literal('events'), days: z.number().int().min(1).max(14).optional(), limit: z.number().int().min(1).max(20).optional() }),
  z.object({ ...base, type: z.literal('button'), label: z.string().max(40), icon: z.string().optional(), action }),
  z.object({ ...base, type: z.literal('section'), name: z.enum(AGENT_SECTIONS) }),
  z.object({ ...base, type: z.literal('list'), items: bound(listItem), numbered: z.boolean().optional(), limit: z.number().int().min(1).max(MAX_ROWS).optional() }),
  z.object({ ...base, type: z.literal('table'), columns: z.array(z.string().max(40)).min(1).max(6), rows: bound(z.array(z.string().max(80)).max(6)) }),
  z.object({ ...base, type: z.literal('timeline'), items: bound(timelineItem), direction: z.enum(['column', 'row']).optional() }),
  z.object({ ...base, type: z.literal('progress'), label: shortText, value: z.union([z.number(), z.string()]), max: z.number().positive().optional(), detail: shortText.optional() }),
  z.object({ ...base, type: z.literal('countdown'), to: z.string(), label: shortText }),
  z.object({ ...base, type: z.literal('chart'), kind: z.enum(['bar', 'line']).optional(), points: bound(chartPoint), unit: z.string().max(8).optional() }),
  z.object({ ...base, type: z.literal('qr'), value: z.string().max(500), caption: z.string().max(80).optional() }),
  z.object({ ...base, type: z.literal('image'), src: z.string().url(), alt: z.string().max(120), aspect: z.enum(['wide', 'square', 'tall']).optional() }),
  z.object({ ...base, type: z.literal('updated') }),
  z.object({ ...base, type: z.literal('choices'), id: z.string().max(40), prompt: shortText.optional(), options: z.array(z.string().max(40)).min(2).max(6) }),
]))

export const AGENT_VIEW_INPUT = {
  title: z.string().max(80).describe('What this view is for, e.g. "Saturday party". Not shown on screen.'),
  placement: z.enum(['main', 'inline']).describe('main: the view replaces the dashboard\'s main column. inline: it sits under the header and the rest of the column stays.'),
  expiresAt: z.string().optional().describe('ISO 8601 with offset. The dashboard goes back to its own layout after this. Omit to keep it until cleared.'),
  refreshMinutes: z.number().int().min(1).max(1440).optional().describe('How often you will refresh the data. "updated" parts turn amber once this passes with no update_view_data.'),
  root: node.describe('The view\'s root part. Usually a stack or grid. Spec in the tool description.'),
  data: z.record(z.string(), z.unknown()).optional().describe('Your own content for the view, bound with {{data.…}} or { "bind": "data.…" }. update_view_data changes it later without resending the layout.'),
}

export interface AgentViewContext {
  lights: Light[]
  lists: TodoList[]
  data: AgentData
}

// What the view can reference right now, read through the app's own routes
export async function loadAgentViewContext(): Promise<AgentViewContext> {
  const [lights, lists, events, weather] = await Promise.all([
    $fetch<Light[]>('/api/lights'),
    $fetch<TodoList[]>('/api/todos'),
    $fetch<CalendarEvent[]>('/api/calendar'),
    $fetch<{ list: AgentForecastEntry[] }>('/api/weather'),
  ])
  const now = new Date()
  const local = (options: Intl.DateTimeFormatOptions) => now.toLocaleString('en-AU', { timeZone: TIMEZONE, ...options })
  const data = agentData({
    now: now.getTime(),
    time: local({ hour: 'numeric', minute: '2-digit' }),
    date: local({ dateStyle: 'long' }),
    hour: Number(local({ hour: 'numeric', hourCycle: 'h23' })),
    lights,
    lists,
    events,
    forecast: weather.list,
  })
  return { lights, lists, data }
}

const icons = new Set<string>(SOLAR_ICONS)

function boundLists(node: AgentNode) {
  if (node.type === 'list' || node.type === 'timeline') return [node.items]
  if (node.type === 'table') return [node.rows]
  if (node.type === 'chart') return [node.points]
  return []
}

function isPublicUrl(raw: string) {
  try {
    parsePublicUrl(raw)
    return true
  }
  catch {
    return false
  }
}

function checkDataSize(data: Record<string, unknown>) {
  const bytes = JSON.stringify(data).length
  return bytes > MAX_DATA_BYTES ? [`data is ${bytes} bytes; at most ${MAX_DATA_BYTES}.`] : []
}

function nodeStrings(node: AgentNode): string[] {
  return Object.values(node).filter((value): value is string => typeof value === 'string')
}

// Limits zod can't express, and references to things the household doesn't
// have. Errors block publishing; warnings (bindings that resolve to nothing
// right now) don't
export function checkAgentView(view: AgentView, context: AgentViewContext) {
  const errors: string[] = []
  const warnings: string[] = []
  const data = { ...context.data, data: view.data ?? {} }
  let count = 0

  function visit(node: AgentNode, depth: number, path: string) {
    count++
    if (depth > MAX_DEPTH) errors.push(`${path}: nested deeper than ${MAX_DEPTH} levels.`)
    const where = `${path} (${node.type}${node.id ? ` "${node.id}"` : ''})`
    const icon = node.type === 'icon' ? node.name : node.type === 'stat' || node.type === 'button' ? node.icon : undefined
    if (icon && !icons.has(icon)) errors.push(`${where}: unknown icon "${icon}". Use one from the catalogue.`)
    if (node.type === 'light' && !findLight(context.lights, node.entityId)) errors.push(`${where}: no light "${node.entityId}".`)
    if (node.type === 'todoList' && !findList(context.lists, node.list)) errors.push(`${where}: no to-do list "${node.list}".`)
    if (node.type === 'button') {
      const { action } = node
      if (action.type === 'toggleLight' && !findLight(context.lights, action.entityId)) errors.push(`${where}: no light "${action.entityId}".`)
      if (action.type === 'addTodo' && !findList(context.lists, action.list)) errors.push(`${where}: no to-do list "${action.list}".`)
      if (action.type === 'setTheme' && !isThemeId(action.theme)) errors.push(`${where}: no theme "${action.theme}".`)
      if (action.type === 'openPanel' && !isSidePageKey(action.page)) errors.push(`${where}: no panel page "${action.page}".`)
    }
    for (const binding of [...nodeStrings(node).flatMap(bindingPaths), ...(node.when ? [node.when.bind] : [])]) {
      if (readPath(data, binding) === undefined) warnings.push(`${where}: {{${binding}}} resolves to nothing right now.`)
    }
    for (const rows of boundLists(node)) {
      if (!Array.isArray(rows) && !Array.isArray(readPath(data, rows.bind))) warnings.push(`${where}: ${rows.bind} isn't a list right now.`)
    }
    if (node.type === 'image' && !isPublicUrl(node.src)) errors.push(`${where}: image src must be a public http(s) URL.`)
    if (node.type === 'countdown' && Number.isNaN(Date.parse(fillBindings(node.to, data)))) errors.push(`${where}: "to" isn't an ISO 8601 date.`)
    for (const key of ['from', 'until'] as const) {
      if (node[key] && Number.isNaN(Date.parse(node[key]))) errors.push(`${where}: "${key}" isn't an ISO 8601 date.`)
    }
    if ('children' in node) node.children.forEach((child, index) => visit(child, depth + 1, `${path}.children[${index}]`))
  }

  visit(view.root, 1, 'root')
  if (count > MAX_NODES) errors.push(`${count} parts; at most ${MAX_NODES}.`)
  if (view.data) errors.push(...checkDataSize(view.data))
  if (view.expiresAt && Number.isNaN(Date.parse(view.expiresAt))) errors.push(`expiresAt "${view.expiresAt}" isn't an ISO 8601 date.`)
  return { errors, warnings }
}

export async function getAgentView(): Promise<PublishedAgentView | null> {
  const view = await useStorage('agent').getItem<PublishedAgentView>('view')
  return view && (!view.expiresAt || Date.parse(view.expiresAt) > Date.now()) ? view : null
}

async function storeAgentView(view: PublishedAgentView | null) {
  if (view) await useStorage('agent').setItem('view', view)
  else await useStorage('agent').removeItem('view')
  publishHomeUpdate({ kind: 'view', view })
  return view
}

export function publishAgentView(view: AgentView | null): Promise<PublishedAgentView | null> {
  const now = new Date().toISOString()
  return storeAgentView(view && { ...view, publishedAt: now, dataUpdatedAt: now })
}

// RFC 7396 JSON merge patch: objects merge, null deletes, anything else
// (arrays included) replaces
function mergePatch(target: unknown, patch: unknown): unknown {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return patch
  const result: Record<string, unknown> = target && typeof target === 'object' && !Array.isArray(target) ? { ...target as Record<string, unknown> } : {}
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) delete result[key]
    else result[key] = mergePatch(result[key], value)
  }
  return result
}

// The view's data changes; its layout (and the answers given) stay
export async function patchAgentViewData(patch: Record<string, unknown>): Promise<{ view: PublishedAgentView } | { error: string }> {
  const view = await getAgentView()
  if (!view) return { error: 'No view is published. Call set_view first.' }
  const data = mergePatch(view.data ?? {}, patch) as Record<string, unknown>
  const [tooLarge] = checkDataSize(data)
  if (tooLarge) return { error: tooLarge }
  return { view: (await storeAgentView({ ...view, data, dataUpdatedAt: new Date().toISOString() }))! }
}

const MAX_EVENTS = 50

// A tap on a choices option or a reply button: shown as answered on every
// screen (view.answers) and queued for the agent (get_view_events)
export async function recordAgentViewAnswer(source: string, value: string): Promise<AgentViewEvent | null> {
  const view = await getAgentView()
  if (!view || !answerable(view.root, source, value)) return null
  const event: AgentViewEvent = { id: crypto.randomUUID(), at: new Date().toISOString(), view: view.title, source, value }
  const events = await useStorage('agent').getItem<AgentViewEvent[]>('view-events') ?? []
  await useStorage('agent').setItem('view-events', [...events, event].slice(-MAX_EVENTS))
  await storeAgentView({ ...view, answers: { ...view.answers, [source]: value } })
  return event
}

// Only answers the view actually offers: an option of that choices part,
// or the value of that reply button
function answerable(node: AgentNode, source: string, value: string): boolean {
  if (node.type === 'choices' && node.id === source) return node.options.includes(value)
  if (node.type === 'button' && node.action.type === 'reply' && replySource(node) === source) return node.action.value === value
  return 'children' in node && node.children.some(child => answerable(child, source, value))
}

// Queued answers, oldest first. Taking them clears the queue
export async function takeAgentViewEvents(keep = false): Promise<AgentViewEvent[]> {
  const events = await useStorage('agent').getItem<AgentViewEvent[]>('view-events') ?? []
  if (!keep) await useStorage('agent').removeItem('view-events')
  return events
}
