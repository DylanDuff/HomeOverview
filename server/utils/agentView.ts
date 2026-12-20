import { z } from 'zod'
import { AGENT_SECTIONS } from '#shared/types/agentView'
import type { AgentNode, AgentView, PublishedAgentView } from '#shared/types/agentView'
import type { CalendarEvent, Light, TodoList } from '#shared/types/home'
import { isThemeId } from '#shared/types/theme'
import { agentData, bindingPaths, findLight, findList, readPath } from '#shared/utils/agentData'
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
}

const action = z.discriminatedUnion('type', [
  z.object({ type: z.literal('toggleLight'), entityId: z.string() }),
  z.object({ type: z.literal('addTodo'), list: z.string(), text: shortText }),
  z.object({ type: z.literal('setTheme'), theme: z.string() }),
  z.object({ type: z.literal('openPanel'), page: z.string() }),
])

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
]))

export const AGENT_VIEW_INPUT = {
  title: z.string().max(80).describe('What this view is for, e.g. "Saturday party". Not shown on screen.'),
  placement: z.enum(['main', 'inline']).describe('main: the view replaces the dashboard\'s main column. inline: it sits under the header and the rest of the column stays.'),
  expiresAt: z.string().optional().describe('ISO 8601 with offset. The dashboard goes back to its own layout after this. Omit to keep it until cleared.'),
  root: node.describe('The view\'s root part. Usually a stack or grid. Spec in the tool description.'),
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

function nodeStrings(node: AgentNode): string[] {
  return Object.values(node).filter((value): value is string => typeof value === 'string')
}

// Limits zod can't express, and references to things the household doesn't
// have. Errors block publishing; warnings (bindings that resolve to nothing
// right now) don't
export function checkAgentView(view: AgentView, context: AgentViewContext) {
  const errors: string[] = []
  const warnings: string[] = []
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
      if (readPath(context.data, binding) === undefined) warnings.push(`${where}: {{${binding}}} resolves to nothing right now.`)
    }
    if ('children' in node) node.children.forEach((child, index) => visit(child, depth + 1, `${path}.children[${index}]`))
  }

  visit(view.root, 1, 'root')
  if (count > MAX_NODES) errors.push(`${count} parts; at most ${MAX_NODES}.`)
  if (view.expiresAt && Number.isNaN(Date.parse(view.expiresAt))) errors.push(`expiresAt "${view.expiresAt}" isn't an ISO 8601 date.`)
  return { errors, warnings }
}

export async function getAgentView(): Promise<PublishedAgentView | null> {
  const view = await useStorage('agent').getItem<PublishedAgentView>('view')
  return view && (!view.expiresAt || Date.parse(view.expiresAt) > Date.now()) ? view : null
}

export async function publishAgentView(view: AgentView | null): Promise<PublishedAgentView | null> {
  const published = view && { ...view, publishedAt: new Date().toISOString() }
  if (published) await useStorage('agent').setItem('view', published)
  else await useStorage('agent').removeItem('view')
  publishHomeUpdate({ kind: 'view', view: published })
  return published
}
