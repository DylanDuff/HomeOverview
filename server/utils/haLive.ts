import type { Device, HomeUpdate, Light, MediaPlayerState, PanelCandidate, TodoList } from '#shared/types/home'
import { PANEL_DOMAINS, domainOf } from '#shared/utils/devices'
import type { Presence } from '#shared/types/kiosk'

// One shared WebSocket to Home Assistant for the whole server. Keeps the
// latest light / device / media / todo state in memory and fans changes out to
// listeners (the SSE stream). The HA token never leaves the server.
//
// Protocol: https://developers.home-assistant.io/docs/api/websocket
//   auth_required → auth → auth_ok
//   get_states                  initial snapshot
//   config/*_registry/list      entity, device and area registries
//                               (names and areas, see haRegistry.ts);
//                               reloaded on *_registry_updated events
//   subscribe_events            state_changed for lights / the TV
//   todo/item/subscribe         per todo list; HA sends the full item list
//                               on subscribe and after every change
//   ping                        heartbeat; a socket that stops answering is
//                               dropped and reconnected (a half-open socket
//                               would otherwise look connected but stay silent)

type Listener = (update: HomeUpdate) => void

interface HaMessage {
  id?: number
  type: string
  success?: boolean
  result?: unknown
  event?: {
    data?: { entity_id?: string, new_state?: HaState | null }
    items?: HaTodoItem[]
  }
  message?: string
}

const RECONNECT_MIN_MS = 1_000
const RECONNECT_MAX_MS = 30_000
const HEARTBEAT_MS = 30_000
const HEARTBEAT_TIMEOUT_MS = 10_000

const listeners = new Set<Listener>()
const lights = new Map<string, Light>()
const devices = new Map<string, Device>()
// Raw states of everything the side panel could show: the picker's list,
// and re-mapped when the registry (names) changes
const panelStates = new Map<string, HaState>()
const todos = new Map<string, TodoList>()
const presence = new Map<string, Presence>()
let mediaPlayer: MediaPlayerState | null = null

let socket: WebSocket | null = null
let started = false
let nextId = 1
let reconnectDelay = RECONNECT_MIN_MS
let heartbeat: ReturnType<typeof setInterval> | null = null
// Lists subscribed on the current socket; reset on reconnect
const subscribedTodos = new Set<string>()
// Replies and subscription events are routed back by message id
const handlers = new Map<number, (message: HaMessage) => void>()

// For the kinds kept here: the value an update carries and the one it
// would replace (undefined when there's none yet)
function versionsOf(update: HomeUpdate): [next: unknown, previous: unknown] | null {
  if (update.kind === 'light') return [update.light, lights.get(update.light.entityId)]
  if (update.kind === 'device') return [update.device, devices.get(update.device.entityId)]
  if (update.kind === 'media') return [update.player, mediaPlayer ?? undefined]
  if (update.kind === 'todo') return [update.list, todos.get(update.list.entityId)]
  if (update.kind === 'presence') return [update.presence, presence.get(update.presence.entityId)]
  return null
}

function emit(update: HomeUpdate) {
  // HA sends state_changed for attribute churn the dashboard doesn't show
  // (a TV's play position, a light's last-changed time…). Pass on only a
  // change to what the page would draw, or every open screen re-renders
  // for nothing. The mappers build fresh objects with stable key order.
  const versions = versionsOf(update)
  if (versions && versions[1] !== undefined && JSON.stringify(versions[0]) === JSON.stringify(versions[1])) return
  if (update.kind === 'light') lights.set(update.light.entityId, update.light)
  else if (update.kind === 'device') devices.set(update.device.entityId, update.device)
  else if (update.kind === 'media') mediaPlayer = update.player
  else if (update.kind === 'todo') todos.set(update.list.entityId, update.list)
  else if (update.kind === 'presence') presence.set(update.presence.entityId, update.presence)
  for (const listener of listeners) listener(update)
}

// For non-HA updates (e.g. a newly published summary) to reach stream clients
export function publishHomeUpdate(update: HomeUpdate) {
  emit(update)
}

function send(payload: Record<string, unknown>, onMessage?: (message: HaMessage) => void) {
  const id = nextId++
  if (onMessage) handlers.set(id, onMessage)
  socket?.send(JSON.stringify({ id, ...payload }))
  return id
}

function applyState(state: HaState) {
  if (PANEL_DOMAINS.includes(domainOf(state.entity_id))) panelStates.set(state.entity_id, state)
  if (state.entity_id.startsWith('todo.')) subscribeTodoList(state)
  else if (state.entity_id.startsWith('light.')) emit({ kind: 'light', light: toLight(state) })
  else if (isDeviceEntity(state)) emit({ kind: 'device', device: toDevice(state) })
  else if (state.entity_id === MEDIA_PLAYER_ENTITY) emit({ kind: 'media', player: toMediaPlayer(state) })
  else if (isPresenceEntity(state)) emit({ kind: 'presence', presence: toPresence(state) })
}

// Idempotent per socket, so lists created after startup (seen first as a
// state_changed) get subscribed too
function subscribeTodoList(state: HaState) {
  if (subscribedTodos.has(state.entity_id)) return
  subscribedTodos.add(state.entity_id)
  const name = friendlyName(state)
  send({ type: 'todo/item/subscribe', entity_id: state.entity_id }, (message) => {
    if (message.type !== 'event' || !message.event?.items) return
    emit({ kind: 'todo', list: { entityId: state.entity_id, name, items: message.event.items.map(toTodoItem) } })
  })
}

// Resolves once with the command's result (null if it failed)
function request<T>(payload: Record<string, unknown>): Promise<T | null> {
  return new Promise((resolve) => {
    send(payload, message => resolve(message.type === 'result' && message.success ? message.result as T : null))
  })
}

async function loadRegistry() {
  const [entities, devices, areas] = await Promise.all([
    request<HaEntityEntry[]>({ type: 'config/entity_registry/list' }),
    request<HaDeviceEntry[]>({ type: 'config/device_registry/list' }),
    request<HaAreaEntry[]>({ type: 'config/area_registry/list' }),
  ])
  if (entities && devices && areas) setRegistry(entities, devices, areas)
}

const REGISTRY_EVENTS = ['entity_registry_updated', 'device_registry_updated', 'area_registry_updated']

async function onAuthenticated(ws: WebSocket) {
  reconnectDelay = RECONNECT_MIN_MS
  startHeartbeat(ws)

  // Names come from the registry when a state lacks one, so load it first
  await loadRegistry()
  for (const eventType of REGISTRY_EVENTS) {
    send({ type: 'subscribe_events', event_type: eventType }, async (message) => {
      if (message.type !== 'event') return
      await loadRegistry()
      for (const state of panelStates.values()) applyState(state)
    })
  }

  send({ type: 'get_states' }, (message) => {
    if (message.type !== 'result' || !message.success) return
    for (const state of message.result as HaState[]) applyState(state)
  })

  send({ type: 'subscribe_events', event_type: 'state_changed' }, (message) => {
    if (message.type !== 'event') return
    const newState = message.event?.data?.new_state
    if (newState) applyState(newState)
    // Removed from HA: keep it out of the picker
    else if (message.event?.data?.entity_id) panelStates.delete(message.event.data.entity_id)
  })
}

// Any reply proves the socket is alive; no reply in time means it's dead
function startHeartbeat(ws: WebSocket) {
  heartbeat = setInterval(() => {
    const timeout = setTimeout(() => reconnect(ws), HEARTBEAT_TIMEOUT_MS)
    const id = send({ type: 'ping' }, () => {
      clearTimeout(timeout)
      handlers.delete(id)
    })
  }, HEARTBEAT_MS)
}

// Shared by a normal close and a failed heartbeat. A half-open socket may
// never fire 'close', so this doesn't wait for it.
function reconnect(ws: WebSocket) {
  if (socket !== ws) return
  socket = null
  handlers.clear()
  subscribedTodos.clear()
  if (heartbeat) clearInterval(heartbeat)
  heartbeat = null
  ws.close()
  setTimeout(connect, reconnectDelay)
  reconnectDelay = Math.min(reconnectDelay * 2, RECONNECT_MAX_MS)
}

function connect() {
  const { haToken } = useRuntimeConfig()
  const ws = new WebSocket(`${HA_BASE.replace(/^http/, 'ws')}/api/websocket`)
  socket = ws

  ws.addEventListener('message', (raw) => {
    const message = JSON.parse(String(raw.data)) as HaMessage
    if (message.type === 'auth_required') ws.send(JSON.stringify({ type: 'auth', access_token: haToken }))
    else if (message.type === 'auth_ok') void onAuthenticated(ws)
    else if (message.type === 'auth_invalid') console.error('[haLive] auth rejected:', message.message)
    else if (message.id !== undefined) handlers.get(message.id)?.(message)
  })

  ws.addEventListener('close', () => reconnect(ws))

  // 'close' always follows 'error'; reconnection is handled there
  ws.addEventListener('error', () => {})
}

// Everything currently known, as updates, for a newly connected client
export function haSnapshot(): HomeUpdate[] {
  return [
    ...[...lights.values()].map(light => ({ kind: 'light', light }) as const),
    ...[...devices.values()].map(device => ({ kind: 'device', device }) as const),
    ...(mediaPlayer ? [{ kind: 'media', player: mediaPlayer } as const] : []),
    ...[...todos.values()].map(list => ({ kind: 'todo', list }) as const),
    ...[...presence.values()].map(entry => ({ kind: 'presence', presence: entry }) as const),
  ]
}

export function haPresence(): Presence[] {
  return [...presence.values()]
}

// Everything the side panel could show, for the settings picker. The TV
// card drives one media player (MEDIA_PLAYER_ENTITY), so it's the only one.
export function haPanelCandidates(): PanelCandidate[] {
  return [...panelStates.values()]
    .filter((state) => {
      const domain = domainOf(state.entity_id)
      if (domain === 'media_player') return state.entity_id === MEDIA_PLAYER_ENTITY
      return !registryEntry(state.entity_id)?.secondary
    })
    .map(state => ({
      entityId: state.entity_id,
      name: friendlyName(state),
      domain: domainOf(state.entity_id),
      area: registryEntry(state.entity_id)?.area ?? null,
    }))
}

// Starts the HA connection (once). REST routes call it too, so names from
// the registry are available before any dashboard opens the stream.
export function ensureHaLive() {
  if (started) return
  started = true
  connect()
}

// Starts the HA connection on first use. Returns an unsubscribe function.
export function onHomeUpdate(listener: Listener): () => void {
  ensureHaLive()
  listeners.add(listener)
  return () => listeners.delete(listener)
}
