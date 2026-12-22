import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import type { ArrConfigView } from '#shared/types/arr'
import { ARR_SERVICES } from '#shared/types/arr'
import { BACKDROP_INTERVALS, BACKDROP_SOURCES, type BackdropConfigView } from '#shared/types/backdrop'
import type { EmailAccountInput, EmailAccountsResponse } from '#shared/types/email'
import type { CalendarSource, PanelCandidate, SettingsButton } from '#shared/types/home'
import type { FeedSource } from '#shared/types/news'
import type { SeerrConfigView } from '#shared/types/seerr'
import { THEMES } from '#shared/types/theme'
import { EFFECTS_MODES } from '#shared/utils/effects'
import { COLOURED_THEMES, resolveColours, themeColourOptions, type SavedThemeColours } from '#shared/utils/themeColours'
import { TIME_PATTERN } from '#shared/utils/deviceSettings'
import { SIDE_PAGE_KEYS, type SidePages } from '#shared/utils/sidePages'
import { DATE_PATTERN, LAYOUT_DETAILS, layoutAt, onHoliday, type LayoutConfig } from '#shared/utils/layouts'

// MCP tools for the dashboard's settings: everything Settings shows, read
// and changed by an agent. Both tools are built from SETTINGS below, one
// entry per setting: add a setting there and it's in settings_context and
// update_settings. Docs: docs/mcp.md#settings.
//
// Household settings are read and written through the same /api/* routes
// the Settings page uses, so they're checked the same way and reach every
// open dashboard live. The wall frame's own settings live in its
// localStorage, so they're sent to it as a `frameSettings` update on the
// live stream; the frame applies them and reports them back (POST
// /api/kiosk/state).
//
// No passwords or API keys go through here, in or out: those are typed in
// Settings, so they never sit in an agent's transcript. Nor can an agent
// change where a saved secret is sent (an email account's server or
// username, a service's address): pointed at its own host, it would
// receive the password or key. Those stay in Settings too.

interface Setting<Input extends z.ZodType> {
  // What it is and how to change it, for the agent. The schema says the shape
  about: string
  input: Input
  // What settings_context shows. A failure (Home Assistant down, say) shows
  // as { unavailable } and the rest still come back
  read: () => Promise<unknown>
  // Throws with a message the agent can act on (the route's, usually)
  write: (value: z.infer<Input>) => Promise<void>
}

const setting = <Input extends z.ZodType>(definition: Setting<Input>) => definition

const put = (route: string, body: unknown) => $fetch(route, { method: 'PUT', body: body as Record<string, unknown> })
const remove = (route: string) => $fetch(route, { method: 'DELETE' })

const TIME = z.string().regex(TIME_PATTERN, 'HH:MM, 24-hour')

// Seerr, Sonarr and Radarr: read, or removed with null. Setting one up or
// changing its address means its API key, so that's Settings > Media.
function serviceSetting(name: string, route: string) {
  return setting({
    about: `${name}, behind its section of the Media page. null removes it (ask first). Adding it or changing its address is only in Settings > Media, since it needs the API key.`,
    input: z.null(),
    read: async () => {
      const { url, keyUnreadable } = await $fetch<SeerrConfigView | ArrConfigView>(route)
      return { url, ...(keyUnreadable ? { problem: 'The saved API key can\'t be read; enter it again in Settings.' } : {}) }
    },
    write: async () => void await remove(route),
  })
}

const SETTINGS = {
  theme: setting({
    about: 'Household theme, on every screen. "default" is the live Sky theme.',
    input: z.enum(THEMES),
    read: async () => ({ current: await $fetch<string>('/api/theme'), options: THEMES }),
    write: async theme => void await put('/api/theme', { theme }),
  }),

  themeColours: setting({
    about: 'The colours of a theme that lets them be changed (themeColours lists those themes, their slots and presets). Give a preset, colours (#rrggbb by slot), or both: colours go on top of the preset, or of the current ones without a preset. Kept per theme; doesn\'t switch to it.',
    input: z.object({
      theme: z.enum(COLOURED_THEMES),
      preset: z.string().optional(),
      colours: z.record(z.string(), z.string()).optional(),
    }),
    read: async () => {
      const saved = await $fetch<SavedThemeColours>('/api/theme-colours')
      return COLOURED_THEMES.map(theme => ({ theme, current: resolveColours(theme, saved[theme]), ...themeColourOptions(theme)! }))
    },
    write: async ({ theme, preset: presetKey, colours }) => {
      const { presets } = themeColourOptions(theme)!
      const preset = presets.find(({ key }) => key === presetKey)
      if (presetKey && !preset) throw new Error(`No preset "${presetKey}" for ${theme}. Presets: ${presets.map(({ key }) => key).join(', ')}.`)
      const base = preset?.colours ?? resolveColours(theme, (await $fetch<SavedThemeColours>('/api/theme-colours'))[theme])
      await put('/api/theme-colours', { theme, colours: { ...base, ...colours } })
    },
  }),

  settingsButton: setting({
    about: 'Whether every screen\'s dashboard shows the settings button in its bottom-left corner. While hidden, "Edit devices" becomes "Open settings" at the foot of the side panel\'s Home page.',
    input: z.boolean(),
    read: async () => (await $fetch<SettingsButton>('/api/settings-button')).visible,
    write: async visible => void await put('/api/settings-button', { visible }),
  }),

  panelPages: setting({
    about: 'Side panel pages in display order. Pages left out go on the end; none can be removed. Media shows only once Seerr, Sonarr or Radarr is set up.',
    input: z.array(z.enum(SIDE_PAGE_KEYS)),
    read: async () => {
      const pages = await $fetch<SidePages>('/api/side-pages')
      return { order: pages.order, hiddenUntilSetUp: pages.unavailable }
    },
    write: async order => void await put('/api/side-pages', { order }),
  }),

  homePanel: setting({
    about: 'Entity ids on the side panel\'s Home page, in order (the complete list). Pick from homePanel.available. null resets to the TV and every light.',
    input: z.array(z.string()).nullable(),
    read: async () => {
      const [panel, candidates] = await Promise.all([$fetch<string[]>('/api/ha/panel'), $fetch<PanelCandidate[]>('/api/ha/entities')])
      const names = new Map(candidates.map(candidate => [candidate.entityId, candidate.name]))
      return {
        shown: panel.map(entityId => ({ entityId, name: names.get(entityId) ?? null })),
        available: candidates.map(({ entityId, name, domain, area }) => ({ entityId, name, type: domain, area })),
      }
    },
    write: async entities => void await (entities === null ? remove('/api/ha/panel') : put('/api/ha/panel', entities)),
  }),

  hiddenCalendars: setting({
    about: 'Calendar entity ids to hide (the complete list); every other calendar shows, including ones added to Home Assistant later. [] shows them all.',
    input: z.array(z.string()),
    read: async () => (await $fetch<CalendarSource[]>('/api/calendars')).map(({ entityId, name, shown }) => ({ entityId, name, shown })),
    write: async hidden => void await put('/api/calendars', { hidden }),
  }),

  newsFeeds: setting({
    about: 'The complete News feed list, at most 10. Each URL must be a public RSS or Atom feed; it is fetched to check.',
    input: z.array(z.object({ url: z.string(), label: z.string() })),
    read: () => $fetch<FeedSource[]>('/api/feeds'),
    write: async feeds => void await put('/api/feeds', feeds),
  }),

  layouts: setting({
    about: 'When each dashboard layout shows on every screen: weekday, weekday evening, weekend day, weekend evening, night. Weekends, all-day events in dayOffCalendars and holiday mode use the weekend layouts; evenings and nights follow what tomorrow is. Pass only what should change. Times are HH:MM local; a night time earlier than dayStart means after midnight.',
    input: z.object({
      dayStart: TIME.optional().describe('The day\'s layouts start and the night ends.'),
      eveningStart: TIME.optional().describe('The evening layouts start.'),
      nightStart: TIME.optional().describe('The night layout starts before a working day (Sun to Thu).'),
      lateNightStart: TIME.optional().describe('The night layout starts before a day off (Fri, Sat, a holiday eve).'),
      dayOffCalendars: z.array(z.string()).optional().describe('Calendar entity ids (from hiddenCalendars) whose all-day events are days off, like public holidays or leave. The complete list.'),
      holidayUntil: z.string().regex(DATE_PATTERN, 'YYYY-MM-DD').nullable().optional().describe('Holiday mode: weekend layouts every day up to and including this date. null turns it off.'),
    }),
    read: async () => {
      const config = await $fetch<LayoutConfig>('/api/layouts')
      const now = new Date()
      return {
        ...config.schedule,
        holidayMode: onHoliday(config.schedule, now),
        showingNow: LAYOUT_DETAILS[layoutAt(now, config)].label,
        upcomingDaysOff: config.daysOff,
      }
    },
    write: async schedule => void await put('/api/layouts', schedule),
  }),

  backdrop: setting({
    about: 'The background photo behind photo themes (Gallery). source: upload (the image uploaded in Settings), unsplash (one photo, by unsplashPhotoId) or topic (Unsplash photos matching topic, changed every intervalMinutes). Unsplash needs its access key saved in Settings first. Uploading is only in Settings.',
    input: z.object({
      source: z.enum(BACKDROP_SOURCES).optional(),
      unsplashPhotoId: z.string().optional().describe('The id at the end of an unsplash.com/photos/… link.'),
      topic: z.string().optional().describe('What the photos should show, e.g. "mountains".'),
      intervalMinutes: z.union(BACKDROP_INTERVALS.map(minutes => z.literal(minutes))).optional(),
    }),
    read: async () => {
      const { source, hasUpload, photo, topic, intervalMinutes, hasUnsplashKey, error } = await $fetch<BackdropConfigView>('/api/backdrop/config')
      return {
        source, hasUpload, topic, intervalMinutes, hasUnsplashKey,
        photo: photo && { id: photo.id, alt: photo.alt, author: photo.author, url: photo.url },
        intervalOptions: BACKDROP_INTERVALS,
        ...(error ? { error } : {}),
      }
    },
    write: async ({ unsplashPhotoId, ...rest }) => void await put('/api/backdrop/config', { ...rest, ...(unsplashPhotoId ? { photoId: unsplashPhotoId } : {}) }),
  }),

  emailAccounts: setting({
    about: 'Changes to the IMAP accounts behind the Email page, by id: its name, which mailbox (folder) it shows, and whether it lists unread or latest messages. remove: true deletes the account (ask first). Adding an account or changing its server, username or password is only in Settings > Email.',
    input: z.array(z.object({
      id: z.string(),
      label: z.string().optional(),
      mailbox: z.string().optional(),
      show: z.enum(['unread', 'latest']).optional().describe('unread: unread messages only. latest: the newest, read or not.'),
      remove: z.literal(true).optional(),
    })),
    read: async () => (await $fetch<EmailAccountsResponse>('/api/email/accounts')).accounts.map(({ status, ...account }) => ({
      ...account,
      status: status.state,
      ...(status.error ? { error: status.error } : {}),
    })),
    write: async (changes) => {
      const { accounts } = await $fetch<EmailAccountsResponse>('/api/email/accounts')
      for (const { id, remove: removing, ...change } of changes) {
        const account = accounts.find(existing => existing.id === id)
        if (!account) throw new Error(`No email account "${id}".`)
        const route = `/api/email/accounts/${encodeURIComponent(id)}`
        if (removing) {
          await remove(route)
          continue
        }
        const { label, host, port, security, username, mailbox, show } = { ...account, ...change }
        await put(route, { label, host, port, security, username, mailbox, show } satisfies EmailAccountInput)
      }
    },
  }),

  hiddenSenders: setting({
    about: 'Sender addresses hidden from the dashboard\'s inbox (the mailbox itself is untouched). hide and unhide take addresses.',
    input: z.object({ hide: z.array(z.string()).optional(), unhide: z.array(z.string()).optional() }),
    read: () => $fetch<string[]>('/api/email/hidden'),
    write: async ({ hide = [], unhide = [] }) => {
      const changes = [...hide.map(address => ({ address, hidden: true })), ...unhide.map(address => ({ address, hidden: false }))]
      for (const body of changes) await $fetch('/api/email/hidden', { method: 'POST', body })
    },
  }),

  seerr: serviceSetting('Seerr', '/api/seerr/config'),
  ...Object.fromEntries(ARR_SERVICES.map(service => [
    service,
    serviceSetting(service === 'sonarr' ? 'Sonarr' : 'Radarr', `/api/arr/${service}/config`),
  ])) as Record<typeof ARR_SERVICES[number], ReturnType<typeof serviceSetting>>,

  frame: setting({
    about: 'The wall frame\'s own settings (every other screen keeps its own). Sent to the frame live; applies if it\'s connected, and shows here once it reports back. Brightness is control_screen.',
    input: z.object({
      effects: z.enum(EFFECTS_MODES).optional().describe('Performance mode. off: every effect, even on the frame. auto: lightweight on the frame only (default). fast: lightweight everywhere it is set.'),
      panelMode: z.enum(['overlay', 'resize']).optional().describe('overlay: side panel slides over the page (smoothest). resize: the page narrows to make room.'),
      panelOpen: z.boolean().optional().describe('Open or close the side panel.'),
      sleepAt: TIME.nullable().optional().describe('Nightly screen-off time, HH:MM local. null turns the schedule off.'),
      wakeAt: TIME.optional().describe('Screen-on time after the nightly sleep, HH:MM local.'),
      idleDimMinutes: z.number().int().min(0).max(240).optional().describe('Dim after this many minutes without a touch. 0 = never.'),
      presenceEntity: z.string().nullable().optional().describe('Dim while this person or sensor (from home_context presence, by entity id) is away, wake when back. null = off.'),
    }),
    read: async () => {
      const frame = getFrameStatus()
      if (!frame?.settings) return 'Not reported yet: the frame reports when it loads the dashboard.'
      return { ...frame.settings, brightness: frame.brightness, reportedAt: frame.reportedAt }
    },
    write: async (frame) => {
      const patch = Object.fromEntries(Object.entries(frame).filter(([, value]) => value !== undefined))
      if (patch.presenceEntity && !haPresence().some(entry => entry.entityId === patch.presenceEntity)) {
        throw new Error(`"${patch.presenceEntity}" isn't a person or presence sensor. home_context lists them.`)
      }
      if (Object.keys(patch).length) publishHomeUpdate({ kind: 'frameSettings', settings: patch })
    },
  }),
}

type SettingKey = keyof typeof SETTINGS
const SETTING_KEYS = Object.keys(SETTINGS) as SettingKey[]

// Every setting optional: update_settings changes only what it's given
const SETTINGS_INPUT = Object.fromEntries(SETTING_KEYS.map(key => [key, SETTINGS[key].input.optional().describe(SETTINGS[key].about)]))

async function readSettings() {
  const values = await Promise.all(SETTING_KEYS.map(key => SETTINGS[key].read().catch(error => ({ unavailable: routeError(error) }))))
  return Object.fromEntries(SETTING_KEYS.map((key, index) => [key, values[index]]))
}

// Each setting given, in turn. A rejected one doesn't stop the others.
async function updateSettings(input: Record<string, unknown>) {
  const done: string[] = []
  const failed: string[] = []
  for (const key of SETTING_KEYS) {
    if (input[key] === undefined) continue
    try {
      await SETTINGS[key].write(input[key] as never)
      done.push(key)
    }
    catch (error) {
      failed.push(`${key}: ${routeError(error)}`)
    }
  }
  return { done, failed }
}

export function registerSettingsTools(server: McpServer) {
  server.registerTool('settings_context', {
    title: 'Get dashboard settings',
    description: `Every dashboard setting, as Settings shows it, keyed like update_settings: ${SETTING_KEYS.join(', ')}. Never passwords or API keys. Call this before update_settings.`,
    annotations: { readOnlyHint: true },
  }, async () => mcpText(await readSettings()))

  server.registerTool('update_settings', {
    title: 'Change dashboard settings',
    description: 'Change the dashboard\'s settings. Pass only what should change; settings_context shows the current values. List settings replace the whole list. Household settings apply on every screen at once; frame goes to the wall frame. Passwords and API keys can\'t be set here: the person enters those in Settings.',
    inputSchema: SETTINGS_INPUT,
    annotations: { destructiveHint: true },
  }, async (input) => {
    const { done, failed } = await updateSettings(input)
    if (done.length === 0 && failed.length === 0) return mcpFailure('Nothing to change: pass at least one setting.')
    const lines = [
      done.length ? `Changed: ${done.join(', ')}.` : '',
      done.includes('frame') && !getFrameStatus()?.settings ? 'The frame hasn\'t reported in yet, so it may not be connected.' : '',
      failed.length ? `Not changed:\n- ${failed.join('\n- ')}` : '',
    ].filter(Boolean)
    return failed.length ? mcpFailure(lines.join('\n')) : mcpText(lines.join('\n'))
  })
}
