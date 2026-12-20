import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import type { CalendarSource, PanelCandidate } from '#shared/types/home'
import type { FeedSource } from '#shared/types/news'
import { THEMES } from '#shared/types/theme'
import { EFFECTS_MODES } from '#shared/utils/effects'
import { TIME_PATTERN } from '#shared/utils/deviceSettings'
import { SIDE_PAGE_KEYS, type SidePages } from '#shared/utils/sidePages'

// MCP tools for the dashboard's settings: what Settings shows, read and
// changed by an agent. Household-wide settings are written through the same
// /api/* routes the Settings page uses, so they're checked the same way and
// reach every open dashboard live. The wall frame's own settings
// (performance mode, panel, sleep and dimming) live in its localStorage, so
// they're sent to it as a `frameSettings` update on the live stream; the
// frame applies them and reports them back (POST /api/kiosk/state).
// Docs: docs/mcp.md#settings.

const TIME = z.string().regex(TIME_PATTERN, 'HH:MM, 24-hour')

const SETTINGS_INPUT = {
  theme: z.enum(THEMES).optional().describe('Household theme, on every screen. "default" is the live Sky theme.'),
  panelPages: z.array(z.enum(SIDE_PAGE_KEYS)).optional().describe('Side panel pages in display order. Pages left out go on the end; none can be removed.'),
  homePanel: z.array(z.string()).nullable().optional().describe('Entity ids on the side panel\'s Home page, in order (the complete list). Pick from settings_context homePanel.available. null resets to the TV and every light.'),
  hiddenCalendars: z.array(z.string()).optional().describe('Calendar entity ids to hide (the complete list); every other calendar shows. [] shows them all.'),
  newsFeeds: z.array(z.object({ url: z.string(), label: z.string() })).optional().describe('The complete News feed list. Each URL must be a public RSS or Atom feed; it is fetched to check.'),
  frame: z.object({
    effects: z.enum(EFFECTS_MODES).optional().describe('Performance mode. off: every effect, even on the frame. auto: lightweight on the frame only (default). fast: lightweight everywhere it is set.'),
    panelMode: z.enum(['overlay', 'resize']).optional().describe('overlay: side panel slides over the page (smoothest). resize: the page narrows to make room.'),
    sleepAt: TIME.nullable().optional().describe('Nightly screen-off time, HH:MM local. null turns the schedule off.'),
    wakeAt: TIME.optional().describe('Screen-on time after the nightly sleep, HH:MM local.'),
    idleDimMinutes: z.number().int().min(0).max(240).optional().describe('Dim after this many minutes without a touch. 0 = never.'),
    presenceEntity: z.string().nullable().optional().describe('Dim while this person or sensor (from home_context presence, by entity id) is away, wake when back. null = off.'),
  }).optional().describe('The wall frame\'s own settings. Brightness is control_screen.'),
}

type SettingsInput = { [K in keyof typeof SETTINGS_INPUT]: z.infer<typeof SETTINGS_INPUT[K]> }

// Writes one household setting through its Settings route; the route's
// own checks decide, and its message comes back on a rejection
async function putSetting(route: string, body: unknown): Promise<string | null> {
  try {
    await $fetch(route, { method: 'PUT', body: body as Record<string, unknown> })
    return null
  }
  catch (error) {
    return routeError(error)
  }
}

// Home Assistant backs the calendars and the Home page's devices; when it's down,
// those read as the error and the rest of the settings still come back
function orUnavailable<T>(read: Promise<T>): Promise<T | { unavailable: string }> {
  return read.catch(error => ({ unavailable: routeError(error) }))
}

async function applyFrameSettings(frame: NonNullable<SettingsInput['frame']>): Promise<string | null> {
  const patch = Object.fromEntries(Object.entries(frame).filter(([, value]) => value !== undefined))
  if (Object.keys(patch).length === 0) return null
  if (patch.presenceEntity && !haPresence().some(entry => entry.entityId === patch.presenceEntity)) {
    return `"${patch.presenceEntity}" isn't a person or presence sensor. home_context lists them.`
  }
  publishHomeUpdate({ kind: 'frameSettings', settings: patch })
  return null
}

// Each setting given, in turn. A rejected one doesn't stop the others.
async function updateSettings(input: SettingsInput) {
  const writes: [keyof SettingsInput, () => Promise<string | null>][] = [
    ['theme', () => putSetting('/api/theme', { theme: input.theme })],
    ['panelPages', () => putSetting('/api/side-pages', { order: input.panelPages })],
    ['homePanel', () => input.homePanel === null
      ? $fetch('/api/ha/panel', { method: 'DELETE' }).then(() => null, routeError)
      : putSetting('/api/ha/panel', input.homePanel)],
    ['hiddenCalendars', () => putSetting('/api/calendars', { hidden: input.hiddenCalendars })],
    ['newsFeeds', () => putSetting('/api/feeds', input.newsFeeds)],
    ['frame', () => applyFrameSettings(input.frame!)],
  ]
  const done: string[] = []
  const failed: string[] = []
  for (const [key, write] of writes) {
    if (input[key] === undefined) continue
    const error = await write()
    if (error) failed.push(`${key}: ${error}`)
    else done.push(key)
  }
  return { done, failed }
}

export function registerSettingsTools(server: McpServer) {
  server.registerTool('settings_context', {
    title: 'Get dashboard settings',
    description: 'The dashboard\'s settings, as Settings shows them: the household theme, the side panel\'s page order (and pages hidden until their integration is set up), the devices on the Home page and every device that could go there, which calendars show, the News feeds, and the wall frame\'s own settings as it last reported them (performance mode, panel mode, nightly sleep, idle and presence dimming). Call this before update_settings.',
    annotations: { readOnlyHint: true },
  }, async () => {
    const [theme, pages, panel, candidates, calendars, feeds] = await Promise.all([
      $fetch<string>('/api/theme'),
      $fetch<SidePages>('/api/side-pages'),
      orUnavailable($fetch<string[]>('/api/ha/panel')),
      orUnavailable($fetch<PanelCandidate[]>('/api/ha/entities')),
      orUnavailable($fetch<CalendarSource[]>('/api/calendars')),
      $fetch<FeedSource[]>('/api/feeds'),
    ])
    const names = new Map(Array.isArray(candidates) ? candidates.map(candidate => [candidate.entityId, candidate.name]) : [])
    const frame = getFrameStatus()
    return mcpText({
      theme: { current: theme, options: THEMES },
      panelPages: { order: pages.order, hiddenUntilSetUp: pages.unavailable },
      homePanel: {
        shown: Array.isArray(panel) ? panel.map(entityId => ({ entityId, name: names.get(entityId) ?? null })) : panel,
        available: Array.isArray(candidates)
          ? candidates.map(({ entityId, name, domain, area }) => ({ entityId, name, type: domain, area }))
          : candidates,
      },
      calendars: Array.isArray(calendars) ? calendars.map(({ entityId, name, shown }) => ({ entityId, name, shown })) : calendars,
      newsFeeds: feeds,
      frame: frame?.settings
        ? { ...frame.settings, brightness: frame.brightness, reportedAt: frame.reportedAt }
        : 'Not reported yet: the frame reports when it loads the dashboard.',
    })
  })

  server.registerTool('update_settings', {
    title: 'Change dashboard settings',
    description: 'Change the dashboard\'s settings. Pass only what should change. Lists replace the whole setting, so start from settings_context. Household settings (theme, panel pages, Home page devices, calendars, News feeds) apply on every screen at once. frame settings go to the wall frame over the live stream and apply if it\'s connected; settings_context shows them once it reports back.',
    inputSchema: SETTINGS_INPUT,
  }, async (input) => {
    const { done, failed } = await updateSettings(input)
    if (done.length === 0 && failed.length === 0) return mcpFailure('Nothing to change: pass at least one setting.')
    const lines = [
      done.length ? `Changed: ${done.join(', ')}.` : '',
      input.frame && done.includes('frame') && !getFrameStatus()?.settings ? 'The frame hasn\'t reported in yet, so it may not be connected.' : '',
      failed.length ? `Not changed:\n- ${failed.join('\n- ')}` : '',
    ].filter(Boolean)
    return failed.length ? mcpFailure(lines.join('\n')) : mcpText(lines.join('\n'))
  })
}
