import type { HomeUpdate, Light, MediaPlayerState, TodoList } from '#shared/types/home'
import type { Presence } from '#shared/types/kiosk'

// One shared WebSocket to Home Assistant for the whole server. Keeps the
// latest light / media / todo state in memory and fans changes out to
// listeners (the SSE stream). The HA token never leaves the server.
//
// Protocol: https://developers.home-assistant.io/docs/api/websocket
//   auth_required → auth → auth_ok
//   get_states                  initial snapshot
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

function emit(update: HomeUpdate) {
  if (update.kind === 'light') lights.set(update.light.entityId, update.light)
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
  if (state.entity_id.startsWith('todo.')) subscribeTodoList(state)
  else if (state.entity_id.startsWith('light.')) emit({ kind: 'light', light: toLight(state) })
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

function onAuthenticated(ws: WebSocket) {
  reconnectDelay = RECONNECT_MIN_MS
  startHeartbeat(ws)

  send({ type: 'get_states' }, (message) => {
    if (message.type !== 'result' || !message.success) return
    for (const state of message.result as HaState[]) applyState(state)
  })

  send({ type: 'subscribe_events', event_type: 'state_changed' }, (message) => {
    const newState = message.event?.data?.new_state
    if (message.type === 'event' && newState) applyState(newState)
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
    else if (message.type === 'auth_ok') onAuthenticated(ws)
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
    ...(mediaPlayer ? [{ kind: 'media', player: mediaPlayer } as const] : []),
    ...[...todos.values()].map(list => ({ kind: 'todo', list }) as const),
    ...[...presence.values()].map(entry => ({ kind: 'presence', presence: entry }) as const),
  ]
}

export function haPresence(): Presence[] {
  return [...presence.values()]
}

// Starts the HA connection on first use. Returns an unsubscribe function.
export function onHomeUpdate(listener: Listener): () => void {
  if (!started) {
    started = true
    connect()
  }
  listeners.add(listener)
  return () => listeners.delete(listener)
}
