import type { AgentBound, AgentCondition } from '#shared/types/agentView'
import type { CalendarEvent, Light, TodoList } from '#shared/types/home'

// The data an agent view can bind to with {{path}}. Built from the same
// stores the dashboard renders (composables/useAgentData.ts) and, on the
// server, from the same routes, so get_ui_catalogue can show the agent the
// values its bindings will resolve to. Docs: docs/agent-ui.md#bindings.

export interface AgentForecastEntry {
  dt: number
  pop: number
  main: { temp: number, temp_min: number, temp_max: number, feels_like: number }
  weather: { description: string }[]
}

export interface AgentDataInputs {
  now: number
  // Display strings from the dashboard's own clock (useDateTime)
  time: string
  date: string
  // Local hour, 0-23 (the server's clock runs in UTC)
  hour: number
  lights: Light[]
  lists: TodoList[]
  events: CalendarEvent[]
  forecast: AgentForecastEntry[]
}

// light.kitchen_pendant → kitchen_pendant: paths split on dots
const objectId = (entityId: string) => entityId.slice(entityId.indexOf('.') + 1)

const percent = (brightness: number | null) => brightness === null ? 0 : Math.round(brightness / 2.55)

function sameDay(a: Date, b: Date) {
  return a.toDateString() === b.toDateString()
}

export function agentData(inputs: AgentDataInputs) {
  const now = new Date(inputs.now)
  const nowSeconds = inputs.now / 1000
  const current = inputs.forecast.reduce<AgentForecastEntry | null>((closest, entry) =>
    !closest || Math.abs(entry.dt - nowSeconds) < Math.abs(closest.dt - nowSeconds) ? entry : closest, null)
  const today = inputs.forecast.filter(entry => sameDay(new Date(entry.dt * 1000), now))
  const upcoming = inputs.events
    .filter(event => new Date(event.end).getTime() > inputs.now)
    .sort((a, b) => a.start.localeCompare(b.start))
  const next = upcoming.find(event => !event.allDay)

  return {
    time: { now: inputs.time, date: inputs.date, hour: inputs.hour },
    weather: current && {
      temp: Math.round(current.main.temp),
      feelsLike: Math.round(current.main.feels_like),
      conditions: current.weather[0]?.description ?? '',
      high: today.length ? Math.round(Math.max(...today.map(entry => entry.main.temp_max))) : null,
      low: today.length ? Math.round(Math.min(...today.map(entry => entry.main.temp_min))) : null,
      rainChance: today.length ? Math.round(Math.max(...today.map(entry => entry.pop)) * 100) : 0,
    },
    lightsOn: inputs.lights.filter(light => light.state === 'on').length,
    lights: Object.fromEntries(inputs.lights.map(light => [objectId(light.entityId), {
      name: light.name,
      on: light.state === 'on',
      state: light.state,
      brightness: light.state === 'on' ? percent(light.brightness) : 0,
    }])),
    todos: Object.fromEntries(inputs.lists.map(list => [objectId(list.entityId), {
      name: list.name,
      open: list.items.filter(item => item.status === 'needs_action').length,
    }])),
    events: {
      today: upcoming.filter(event => sameDay(new Date(event.start), now)).length,
      next: next && {
        title: next.title,
        time: new Date(next.start).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' }),
        location: next.location ?? '',
      },
    },
  }
}

export type AgentData = ReturnType<typeof agentData>

// Lights and to-do lists are referenced by entity id or name
function byIdOrName<T extends { entityId: string, name: string }>(entries: T[], reference: string): T | undefined {
  const wanted = reference.trim().toLowerCase()
  return entries.find(entry => entry.entityId === reference || entry.name.toLowerCase() === wanted)
}

export const findLight = (lights: Light[], reference: string) => byIdOrName(lights, reference)
export const findList = (lists: TodoList[], reference: string) => byIdOrName(lists, reference)

export function readPath(data: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((value, key) =>
    value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined, data)
}

const BINDING = /\{\{\s*([\w.]+)\s*\}\}/g

// "{{weather.temp}}°" → "24°". Unknown paths render as nothing
export function fillBindings(text: string, data: unknown): string {
  return text.replace(BINDING, (_, path: string) => {
    const value = readPath(data, path)
    return value === undefined || value === null ? '' : String(value)
  })
}

// Every {{path}} in a string, for validation
export function bindingPaths(text: string): string[] {
  return [...text.matchAll(BINDING)].map(match => match[1]!)
}

export function meetsCondition(condition: AgentCondition, data: unknown): boolean {
  const value = readPath(data, condition.bind)
  switch (condition.op) {
    case 'truthy': return Boolean(value)
    case 'falsy': return !value
    case 'eq': return value === condition.value
    case 'ne': return value !== condition.value
    case 'gt': return Number(value) > Number(condition.value)
    case 'lt': return Number(value) < Number(condition.value)
  }
}

// Rows given inline, or read from the view's data ({ bind: 'data.…' }).
// Anything that isn't a list reads as empty
export function resolveBound<T>(rows: AgentBound<T>, data: unknown): T[] {
  if (Array.isArray(rows)) return rows
  const value = readPath(data, rows.bind)
  return Array.isArray(value) ? value as T[] : []
}

// What a reply button's answer is filed under (view.answers, events)
export function replySource(button: { id?: string, label: string }) {
  return button.id ?? button.label
}
