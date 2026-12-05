import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import type { CalendarEvent, Device, Light, MediaPlayerState, TodoList } from '#shared/types/home'
import type { Summary } from '#shared/types/summary'

// MCP tools for an agent to read the household's state and act on it.
// Served at /mcp (server/routes/mcp.ts). Reads reuse the dashboard's own API
// routes, so the agent sees exactly what the screen shows.

const TIMEZONE = 'Australia/Sydney'

interface WeatherEntry {
  dt: number
  pop: number
  main: { temp: number, temp_min: number, temp_max: number, feels_like: number }
  weather: { description: string }[]
}

function text(value: unknown) {
  return { content: [{ type: 'text' as const, text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] }
}

function failure(message: string) {
  return { ...text(message), isError: true }
}

function localDate(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toLocaleDateString('en-CA', { timeZone: TIMEZONE })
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

async function findTodoList(name: string): Promise<TodoList | null> {
  const lists = await $fetch<TodoList[]>('/api/todos')
  const wanted = name.toLowerCase()
  return lists.find(list => list.entityId === name || list.name.toLowerCase() === wanted) ?? null
}

const SUMMARY_INPUT = {
  text: z.string().describe('One paragraph, 60 words at most. Wrap each priority phrase in <em id="…">phrase</em>. No other markup.'),
  priorities: z.record(z.string(), z.object({
    title: z.string().describe('What it is, 1 to 4 words.'),
    when: z.string().optional().describe('YYYY-MM-DD, or YYYY-MM-DDTHH:mm local time when it has a time.'),
    context: z.string().describe('Shown when the phrase is tapped. 25 words at most.'),
    source: z.string().optional().describe('Where it came from, e.g. "Family calendar".'),
  })).describe('Context per priority id used in text. At most 3. Empty object when nothing needs flagging.'),
}

export async function createMcpServer(): Promise<McpServer> {
  const server = new McpServer({ name: 'home-overview', version: '1.0.0' })
  const summaryGuide = await useStorage('assets:docs').getItem<string>('summary-format.md') ?? ''

  server.registerTool('general_context', {
    title: 'Get general context',
    description: 'Current local time, weather (now and per day), upcoming calendar events, open todo items, and when the summary was last published. Call this before writing a summary.',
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
        local: now.toLocaleString('en-AU', { timeZone: TIMEZONE, dateStyle: 'full', timeStyle: 'short' }),
        today: now.toLocaleDateString('en-CA', { timeZone: TIMEZONE }),
        timezone: TIMEZONE,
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
  }, async ({ text: paragraph, priorities }) => {
    const summary: Summary = { text: paragraph.trim(), priorities }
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

  server.registerTool('add_todo_item', {
    title: 'Add a todo item',
    description: 'Add an item to a Home Assistant todo list (e.g. "Shopping List" or "To-do").',
    inputSchema: {
      list: z.string().describe('List name or entity id.'),
      item: z.string(),
      due: z.string().optional().describe('Due date, YYYY-MM-DD.'),
    },
  }, async ({ list, item, due }) => {
    const target = await findTodoList(list)
    if (!target) return failure(`No todo list called "${list}".`)
    await haFetch('/api/services/todo/add_item', {
      method: 'POST',
      body: { entity_id: target.entityId, item, ...(due ? { due_date: due } : {}) },
    })
    return text(`Added "${item}" to ${target.name}.`)
  })

  server.registerTool('complete_todo_item', {
    title: 'Complete a todo item',
    description: 'Mark an open item on a Home Assistant todo list as done.',
    inputSchema: {
      list: z.string().describe('List name or entity id.'),
      item: z.string().describe('The item text as it appears on the list.'),
    },
  }, async ({ list, item }) => {
    const target = await findTodoList(list)
    if (!target) return failure(`No todo list called "${list}".`)
    const match = target.items.find(entry => entry.status === 'needs_action' && entry.summary.toLowerCase() === item.toLowerCase())
    if (!match) return failure(`"${item}" isn't an open item on ${target.name}.`)
    await haFetch('/api/services/todo/update_item', {
      method: 'POST',
      body: { entity_id: target.entityId, item: match.uid, status: 'completed' },
    })
    return text(`Completed "${match.summary}" on ${target.name}.`)
  })

  return server
}
