import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import type { CalendarEvent, Device, Light, MediaPlayerState, TodoItem, TodoList } from '#shared/types/home'
import type { Summary } from '#shared/types/summary'

// MCP tools for an agent to read the household's state and act on it.
// Served at /mcp (server/routes/mcp.ts). Reads reuse the dashboard's own API
// routes, so the agent sees exactly what the screen shows.

interface WeatherEntry {
  dt: number
  pop: number
  main: { temp: number, temp_min: number, temp_max: number, feels_like: number }
  weather: { description: string }[]
}

const text = mcpText
const failure = mcpFailure

function localDate(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toLocaleDateString('en-CA', { timeZone: HOUSEHOLD_TIME_ZONE })
}

// OpenWeatherMap 3-hourly forecast → now + one line per day
function compactWeather(list: WeatherEntry[]) {
  const now = list[0]
  const days = new Map<string, WeatherEntry[]>()
  for (const entry of list) days.set(localDate(entry.dt), [...(days.get(localDate(entry.dt)) ?? []), entry])
  return {
    now: now && { temp: Math.round(now.main.temp), feelsLike: Math.round(now.main.feels_like), conditions: now.weather[0]?.description },
    days: [...days].map(([date, entries]) => ({
      date,
      high: Math.round(Math.max(...entries.map(e => e.main.temp_max))),
      low: Math.round(Math.min(...entries.map(e => e.main.temp_min))),
      rainChance: `${Math.round(Math.max(...entries.map(e => e.pop)) * 100)}%`,
      conditions: [...new Set(entries.map(e => e.weather[0]?.description))].join(', '),
    })),
  }
}

function fetchTodoLists(): Promise<TodoList[]> {
  return $fetch<TodoList[]>('/api/todos')
}

// A list by entity id or name (case-insensitive), or why there isn't one
function matchTodoList(lists: TodoList[], name: string): TodoList | string {
  const wanted = name.trim().toLowerCase()
  return lists.find(list => list.entityId === name || list.name.toLowerCase() === wanted)
    ?? `No todo list called "${name}". Lists: ${lists.map(list => `${list.name} (${list.entityId})`).join(', ') || 'none'}.`
}

// The agent's view of an item: empty fields left out
function describeTodoItem(item: TodoItem) {
  return {
    uid: item.uid,
    summary: item.summary,
    status: item.status,
    ...(item.due && { due: item.due }),
    ...(item.description && { description: item.description }),
  }
}

// An item on `list` by uid or text, or why not (unknown, or several items
// share the text)
function pickTodoItem(list: TodoList, reference: string): TodoItem | string {
  const item = findTodoItem(list, reference)
  if (!item) return `No item "${reference}" on ${list.name}. list_todo_items shows each item's uid.`
  if (Array.isArray(item)) {
    return `${item.length} items on ${list.name} are called "${reference}". Pass one uid: ${item.map(entry => `${entry.uid}${entry.due ? ` (due ${entry.due})` : ''}`).join(', ')}.`
  }
  return item
}

async function resolveTodoItem(listName: string, reference: string): Promise<{ list: TodoList, item: TodoItem } | string> {
  const list = matchTodoList(await fetchTodoLists(), listName)
  if (typeof list === 'string') return list
  const item = pickTodoItem(list, reference)
  return typeof item === 'string' ? item : { list, item }
}

function unsupportedMessage(list: TodoList, unsupported: string[]) {
  return `${list.name} can't store ${unsupported.join(' or ')} (its integration doesn't support it). list_todo_items shows what each list supports.`
}

const TODO_LIST = z.string().describe('List name (e.g. "Shopping list") or entity id (e.g. todo.shopping_list).')
const TODO_ITEM = z.string().describe('The item\'s uid from list_todo_items, or its exact text. Use the uid when several items share the text.')
const TODO_DUE = 'YYYY-MM-DD for a date, or an ISO 8601 date and time with offset (e.g. 2026-12-24T17:00:00+11:00).'

const SUMMARY_INPUT = {
  text: z.string().describe('One paragraph, 60 words at most. Wrap each priority phrase in <em id="…">phrase</em>. No other markup.'),
  priorities: z.record(z.string(), z.object({
    title: z.string().describe('What it is, 1 to 4 words.'),
    when: z.string().optional().describe('YYYY-MM-DD, or YYYY-MM-DDTHH:mm local time when it has a time.'),
    context: z.string().describe('Shown when the phrase is tapped. 25 words at most.'),
    source: z.string().optional().describe('Where it came from, e.g. "Family calendar".'),
  })).describe('Context per priority id used in text. At most 3. Empty object when nothing needs flagging.'),
  urgent: z.array(z.object({
    from: z.string().describe('Who it is from, 1 to 4 words.'),
    context: z.string().describe('What is needed and by when, 25 words at most.'),
  })).optional().describe('Emails that cannot wait for the morning, from your own mail access. At most 2. Usually omitted. The dashboard hides email in the evenings and on days off, so only these show then.'),
}

export async function createMcpServer(): Promise<McpServer> {
  const server = new McpServer({ name: 'home-overview', version: '1.0.0' })
  const summaryGuide = await useStorage('assets:docs').getItem<string>('summary-format.md') ?? ''

  server.registerTool('general_context', {
    title: 'Get general context',
    description: 'Current local time, weather (now and per day), upcoming calendar events, open todo items (text only; list_todo_items has uids, due dates and descriptions), and when the summary was last published. Call this before writing a summary.',
    annotations: { readOnlyHint: true },
  }, async () => {
    const [weather, events, todos, summary] = await Promise.all([
      $fetch<{ list: WeatherEntry[] }>('/api/weather'),
      $fetch<CalendarEvent[]>('/api/calendar'),
      $fetch<TodoList[]>('/api/todos'),
      getPublishedSummary(),
    ])
    const now = new Date()
    return text({
      now: {
        iso: now.toISOString(),
        local: now.toLocaleString('en-AU', { timeZone: HOUSEHOLD_TIME_ZONE, dateStyle: 'full', timeStyle: 'short' }),
        today: now.toLocaleDateString('en-CA', { timeZone: HOUSEHOLD_TIME_ZONE }),
        timezone: HOUSEHOLD_TIME_ZONE,
      },
      weather: compactWeather(weather.list),
      calendar: events.map(({ title, start, end, allDay, location, calendarName }) => ({ title, start, end, allDay, location, calendar: calendarName })),
      todos: todos.map(list => ({ list: list.name, open: list.items.filter(item => item.status === 'needs_action').map(item => item.summary) })),
      lastPublished: { summary: summary?.generatedAt ?? null },
    })
  })

  server.registerTool('home_context', {
    title: 'Get home context',
    description: 'State of the home: every light (on/off, brightness %, availability), the TV (power, open app, volume, muted), the other devices on the dashboard\'s side panel (switches, fans, climate, scenes, scripts), the wall frame\'s screen (awake/dim/off, as last reported), and who or what is present (people, motion sensors).',
    annotations: { readOnlyHint: true },
  }, async () => {
    const [lights, tv, devices, panel] = await Promise.all([
      $fetch<Light[]>('/api/lights'),
      $fetch<MediaPlayerState>('/api/media-player'),
      $fetch<Device[]>('/api/devices'),
      $fetch<string[]>('/api/ha/panel'),
    ])
    return text({
      lights: lights.map(light => ({
        name: light.name,
        state: light.state,
        brightness: light.state === 'on' && light.brightness !== null ? `${Math.round((light.brightness / 255) * 100)}%` : null,
      })),
      tv: {
        state: tv.state,
        app: tv.app,
        volume: tv.volume === null ? null : `${Math.round(tv.volume * 100)}%`,
        muted: tv.muted,
      },
      devices: devices.filter(device => panel.includes(device.entityId)).map(device => ({
        name: device.name,
        type: device.domain,
        state: device.available ? device.state : 'unavailable',
        ...(device.climate ? { current: device.climate.current, target: device.climate.target } : {}),
      })),
      frame: getFrameStatus(),
      presence: haPresence().map(({ name, present }) => ({ name, present })),
    })
  })

  server.registerTool('set_summary', {
    title: 'Publish the dashboard summary',
    description: `Publish the "Latest Updates" summary shown on the household dashboard. It replaces the current one and appears on screen immediately. First call general_context (and home_context if devices are relevant) and write only from what they return. Never invent items. It is rejected with errors if it breaks the limits below. Fix them and call it again. Style issues are returned as warnings but still published. Follow this spec exactly:\n\n${summaryGuide}`,
    inputSchema: SUMMARY_INPUT,
  }, async ({ text: paragraph, priorities, urgent }) => {
    const summary: Summary = { text: paragraph.trim(), priorities, ...(urgent?.length ? { urgent } : {}) }
    const { errors, warnings } = checkSummary(summary)
    if (errors.length) return failure(`Not published. Fix these and call set_summary again:\n- ${errors.join('\n- ')}`)
    const published = await publishSummary(summary)
    return text(`Published at ${published.generatedAt}.${warnings.length ? `\nStyle warnings for next time:\n- ${warnings.join('\n- ')}` : ''}`)
  })

  server.registerTool('control_screen', {
    title: 'Control the wall frame screen',
    description: 'Wake, dim or sleep the wall frame\'s screen, or set its brightness. dim keeps the dashboard running (a tap wakes it). sleep turns the backlight off and stops the page until wakeAt or the power button. Only the frame (the Home HQ kiosk) acts on this. home_context shows its current state.',
    inputSchema: {
      action: z.enum(['wake', 'dim', 'sleep', 'brightness']),
      wakeAt: z.string().optional().describe('dim/sleep only: ISO 8601 time to turn the screen back on.'),
      level: z.number().min(-1).max(1).optional().describe('brightness only: 0 to 1, or -1 for the system setting.'),
    },
  }, async ({ action, wakeAt, level }) => {
    if (action === 'brightness') {
      if (level === undefined) return failure('brightness needs a level from 0 to 1 (or -1).')
      publishHomeUpdate({ kind: 'screen', command: { action, level } })
      return text(`Sent: brightness ${level}.`)
    }
    if (action === 'wake') {
      publishHomeUpdate({ kind: 'screen', command: { action } })
      return text('Sent: wake.')
    }
    let wakeAtMs: number | undefined
    if (wakeAt) {
      wakeAtMs = new Date(wakeAt).getTime()
      if (Number.isNaN(wakeAtMs) || wakeAtMs <= Date.now()) return failure(`wakeAt "${wakeAt}" must be a future ISO 8601 time.`)
    }
    publishHomeUpdate({ kind: 'screen', command: { action, ...(wakeAtMs ? { wakeAt: wakeAtMs } : {}) } })
    return text(`Sent: ${action}${wakeAt ? ` until ${wakeAt}` : ''}. The frame applies it if it's connected.`)
  })

  server.registerTool('add_calendar_event', {
    title: 'Add a calendar event',
    description: 'Create an event in a Home Assistant calendar. For a timed event pass ISO 8601 datetimes with offset (e.g. 2026-10-24T15:30:00+11:00). For an all-day event pass dates (YYYY-MM-DD) and set allDay.',
    inputSchema: {
      title: z.string(),
      start: z.string().describe('ISO 8601 datetime, or YYYY-MM-DD when allDay.'),
      end: z.string().optional().describe('Defaults to start + 1 hour (timed) or the same day (all-day).'),
      allDay: z.boolean().optional(),
      location: z.string().optional(),
      description: z.string().optional(),
      calendar: z.string().optional().describe('Calendar entity id, e.g. calendar.ha_calendar. Defaults to the first calendar.'),
    },
  }, async ({ title, start, end, allDay, location, description, calendar }) => {
    const calendars = await haFetch<{ entity_id: string }[]>('/api/calendars')
    const entityId = calendar ?? calendars[0]?.entity_id
    if (!entityId || !calendars.some(c => c.entity_id === entityId)) {
      return failure(`Unknown calendar. Available: ${calendars.map(c => c.entity_id).join(', ') || 'none'}.`)
    }

    let times: Record<string, string>
    if (allDay) {
      // HA all-day end dates are exclusive
      const endDate = end ?? new Date(new Date(`${start}T00:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10)
      times = { start_date: start, end_date: endDate }
    } else {
      const startTime = new Date(start)
      if (Number.isNaN(startTime.getTime())) return failure(`"${start}" isn't a valid ISO 8601 datetime.`)
      times = { start_date_time: start, end_date_time: end ?? new Date(startTime.getTime() + 3_600_000).toISOString() }
    }

    await haFetch('/api/services/calendar/create_event', {
      method: 'POST',
      body: { entity_id: entityId, summary: title, ...times, ...(location ? { location } : {}), ...(description ? { description } : {}) },
    })
    return text(`Added "${title}" to ${entityId}.`)
  })

  server.registerTool('list_todo_items', {
    title: 'List todo items',
    description: 'Every Home Assistant todo list (the household\'s reminders, e.g. Shopping list, To do) with its items: uid, text, status, due date and description. Each list also says which fields it can store (supports). Call this before editing, moving or deleting items, and use the uids it returns.',
    inputSchema: {
      list: TODO_LIST.optional().describe('Only this list. Defaults to every list.'),
      includeCompleted: z.boolean().optional().describe('Include completed items. Defaults to false (open items only).'),
    },
    annotations: { readOnlyHint: true },
  }, async ({ list, includeCompleted }) => {
    const lists = await fetchTodoLists()
    const chosen = list ? matchTodoList(lists, list) : lists
    if (typeof chosen === 'string') return failure(chosen)
    return text([chosen].flat().map(entry => ({
      list: entry.name,
      entityId: entry.entityId,
      supports: entry.supports,
      open: entry.items.filter(item => item.status === 'needs_action').length,
      items: entry.items.filter(item => includeCompleted || item.status === 'needs_action').map(describeTodoItem),
    })))
  })

  server.registerTool('add_todo_item', {
    title: 'Add a todo item',
    description: 'Add an item to a Home Assistant todo list (e.g. "Shopping list" or "To do").',
    inputSchema: {
      list: TODO_LIST,
      item: z.string().describe('The item\'s text.'),
      due: z.string().optional().describe(`Due ${TODO_DUE}`),
      description: z.string().optional().describe('Notes shown under the item.'),
    },
  }, async ({ list, item, due, description }) => {
    const target = matchTodoList(await fetchTodoLists(), list)
    if (typeof target === 'string') return failure(target)
    const { body, unsupported } = todoFields(target, { due, description })
    if (unsupported.length) return failure(unsupportedMessage(target, unsupported))
    await callTodoService('add_item', target.entityId, { item: item.trim(), ...body })
    return text(`Added "${item.trim()}" to ${target.name}.`)
  })

  server.registerTool('update_todo_item', {
    title: 'Edit a todo item',
    description: 'Change an item on a Home Assistant todo list: rename it, complete or reopen it, set or clear its due date, set or clear its description. Only the fields passed change.',
    inputSchema: {
      list: TODO_LIST,
      item: TODO_ITEM,
      rename: z.string().optional().describe('New text for the item.'),
      status: z.enum(['needs_action', 'completed']).optional().describe('needs_action reopens a completed item.'),
      due: z.string().nullable().optional().describe(`New due: ${TODO_DUE} null or "" clears it.`),
      description: z.string().nullable().optional().describe('New description. null or "" clears it.'),
    },
  }, async ({ list, item, rename, status, due, description }) => {
    const found = await resolveTodoItem(list, item)
    if (typeof found === 'string') return failure(found)
    const { body, unsupported } = todoFields(found.list, { due, description })
    if (unsupported.length) return failure(unsupportedMessage(found.list, unsupported))
    const changes = { ...(rename?.trim() && { rename: rename.trim() }), ...(status && { status }), ...body }
    if (!Object.keys(changes).length) return failure('Nothing to change. Pass rename, status, due or description.')
    await callTodoService('update_item', found.list.entityId, { item: found.item.uid, ...changes })
    const changed = Object.entries({ rename, status, due, description }).filter(([, value]) => value !== undefined).map(([field]) => field)
    return text(`Updated "${found.item.summary}" on ${found.list.name}: ${changed.join(', ')}.`)
  })

  server.registerTool('complete_todo_item', {
    title: 'Complete a todo item',
    description: 'Mark an open item on a Home Assistant todo list as done.',
    inputSchema: { list: TODO_LIST, item: TODO_ITEM },
  }, async ({ list, item }) => {
    const found = await resolveTodoItem(list, item)
    if (typeof found === 'string') return failure(found)
    if (found.item.status === 'completed') return failure(`"${found.item.summary}" is already completed on ${found.list.name}.`)
    await callTodoService('update_item', found.list.entityId, { item: found.item.uid, status: 'completed' })
    return text(`Completed "${found.item.summary}" on ${found.list.name}.`)
  })

  server.registerTool('delete_todo_items', {
    title: 'Delete todo items',
    description: 'Permanently remove items from a Home Assistant todo list, and/or clear all of its completed items. Nothing is deleted if any item can\'t be found. To just tick an item off, use complete_todo_item instead.',
    inputSchema: {
      list: TODO_LIST,
      items: z.array(TODO_ITEM).optional().describe('Items to delete, by uid or exact text.'),
      completed: z.boolean().optional().describe('true also removes every completed item on the list.'),
    },
    annotations: { destructiveHint: true },
  }, async ({ list, items = [], completed }) => {
    if (!items.length && !completed) return failure('Pass items to delete, or completed: true.')
    const target = matchTodoList(await fetchTodoLists(), list)
    if (typeof target === 'string') return failure(target)
    const found: TodoItem[] = []
    for (const reference of items) {
      const result = pickTodoItem(target, reference)
      if (typeof result === 'string') return failure(`Nothing deleted. ${result}`)
      found.push(result)
    }
    if (found.length) await callTodoService('remove_item', target.entityId, { item: found.map(item => item.uid) })
    if (completed) await callTodoService('remove_completed_items', target.entityId)
    const removed = [...found.map(item => `"${item.summary}"`), ...(completed ? ['every completed item'] : [])]
    return text(`Deleted ${removed.join(', ')} from ${target.name}.`)
  })

  server.registerTool('move_todo_item', {
    title: 'Move a todo item to another list',
    description: 'Move an item from one Home Assistant todo list to another, keeping its text, status, due date and description (those the destination list can store). It is added to the destination before it is removed from the source.',
    inputSchema: {
      from: TODO_LIST.describe('The list the item is on now.'),
      item: TODO_ITEM,
      to: TODO_LIST.describe('The list to move it to.'),
    },
  }, async ({ from, item, to }) => {
    const found = await resolveTodoItem(from, item)
    if (typeof found === 'string') return failure(found)
    const target = matchTodoList(await fetchTodoLists(), to)
    if (typeof target === 'string') return failure(target)
    if (target.entityId === found.list.entityId) return failure(`"${found.item.summary}" is already on ${target.name}.`)

    const { summary, due, description, status } = found.item
    const { body, unsupported } = todoFields(target, { due: due ?? undefined, description: description ?? undefined })
    await callTodoService('add_item', target.entityId, { item: summary, ...body })
    if (status === 'completed') {
      // add_item can't set status; the copy is the newest open item with this text
      const copy = matchTodoList(await fetchTodoLists(), target.entityId)
      const added = typeof copy === 'string' ? undefined : copy.items.findLast(entry => entry.summary === summary && entry.status === 'needs_action')
      if (added) await callTodoService('update_item', target.entityId, { item: added.uid, status: 'completed' })
    }
    await callTodoService('remove_item', found.list.entityId, { item: found.item.uid })
    return text(`Moved "${summary}" from ${found.list.name} to ${target.name}.${unsupported.length ? ` Dropped its ${unsupported.join(' and ')}, which ${target.name} can't store.` : ''}`)
  })

  registerSettingsTools(server)

  return server
}
