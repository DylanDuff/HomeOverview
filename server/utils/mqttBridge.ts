import mqtt, { type MqttClient } from 'mqtt'
import type { FrameStatus, ScreenCommand, ScreenState } from '#shared/types/kiosk'
import { THEMES, type ThemeId, isThemeId } from '#shared/types/theme'

// Exposes the wall frame to Home Assistant as one MQTT device, announced via
// MQTT discovery: Screen (select), Brightness (number) and Theme (select).
// Commands reuse the same paths as the app: screen and brightness go to the
// frame over the live stream (like MCP control_screen), theme via setTheme().
// State comes from the frame's own reports and theme changes, so HA also
// sees changes made on the frame or in Settings. Setup: docs/mqtt.md.

export interface MqttOptions {
  url: string
  username: string
  password: string
  discoveryPrefix: string
  baseTopic: string
}

// HA select option → kiosk command. 'off' turns the backlight off and stops
// the page: nothing (MQTT included) can wake it until the power button.
const SCREEN_COMMANDS: Record<ScreenState, ScreenCommand> = {
  awake: { action: 'wake' },
  dim: { action: 'dim' },
  off: { action: 'sleep' },
}
const SCREEN_STATES = Object.keys(SCREEN_COMMANDS) as ScreenState[]

// HA's number entity resets to "unknown" on this payload (system brightness)
const UNKNOWN_PAYLOAD = 'None'

function toPercent(brightness: number | null): string {
  return brightness === null ? UNKNOWN_PAYLOAD : String(Math.round(brightness * 100))
}

export function startMqttBridge(options: MqttOptions): MqttClient {
  const { baseTopic, discoveryPrefix } = options
  const deviceId = `${baseTopic.replace(/\W+/g, '_')}_frame`
  const topic = {
    availability: `${baseTopic}/status`,
    haStatus: `${discoveryPrefix}/status`,
    discovery: `${discoveryPrefix}/device/${deviceId}/config`,
    state: (entity: string) => `${baseTopic}/${entity}/state`,
    command: (entity: string) => `${baseTopic}/${entity}/set`,
  }

  // Shared fields for each entity in the device discovery payload
  const entity = (key: string, platform: string, name: string, icon: string) => ({
    platform,
    unique_id: `${deviceId}_${key}`,
    name,
    icon,
    state_topic: topic.state(key),
    command_topic: topic.command(key),
  })

  const discovery = {
    device: { identifiers: [deviceId], name: 'HomeView frame', manufacturer: 'HomeView', model: 'Wall frame' },
    origin: { name: 'HomeView' },
    availability_topic: topic.availability,
    components: {
      screen: { ...entity('screen', 'select', 'Screen', 'mdi:monitor'), options: SCREEN_STATES },
      brightness: {
        ...entity('brightness', 'number', 'Brightness', 'mdi:brightness-6'),
        min: 0,
        max: 100,
        step: 1,
        mode: 'slider',
        unit_of_measurement: '%',
      },
      theme: { ...entity('theme', 'select', 'Theme', 'mdi:palette'), options: [...THEMES] },
    },
  }

  const client = mqtt.connect(options.url, {
    username: options.username || undefined,
    password: options.password || undefined,
    clientId: `homeview-${Math.random().toString(16).slice(2, 10)}`,
    reconnectPeriod: 5_000,
    will: { topic: topic.availability, payload: 'offline', retain: true, qos: 1 },
  })

  const publishState = (key: string, payload: string) => client.publish(topic.state(key), payload, { retain: true })

  function publishFrame(status: FrameStatus) {
    publishState('screen', status.screen)
    publishState('brightness', toPercent(status.brightness))
  }

  const publishTheme = (theme: ThemeId) => publishState('theme', theme)

  // Discovery plus current state; also re-sent whenever HA restarts
  async function announce() {
    client.publish(topic.discovery, JSON.stringify(discovery), { retain: true, qos: 1 })
    client.publish(topic.availability, 'online', { retain: true, qos: 1 })
    const frame = getFrameStatus()
    if (frame) publishFrame(frame)
    publishTheme(await getTheme())
  }

  const handlers: Record<string, (payload: string) => void> = {
    [topic.haStatus]: (payload) => {
      if (payload === 'online') announce()
    },
    [topic.command('screen')]: (payload) => {
      const command = SCREEN_COMMANDS[payload as ScreenState]
      if (command) publishHomeUpdate({ kind: 'screen', command })
    },
    [topic.command('brightness')]: (payload) => {
      const percent = Number(payload)
      if (Number.isFinite(percent) && percent >= 0 && percent <= 100) {
        publishHomeUpdate({ kind: 'screen', command: { action: 'brightness', level: percent / 100 } })
      }
    },
    [topic.command('theme')]: (payload) => {
      if (isThemeId(payload)) setTheme(payload)
    },
  }

  client.on('connect', () => {
    client.subscribe(Object.keys(handlers))
    announce()
  })

  client.on('message', (messageTopic, payload, packet) => {
    // A retained command would replay on every reconnect; only act on live ones
    if (packet.retain && messageTopic !== topic.haStatus) return
    handlers[messageTopic]?.(payload.toString())
  })

  client.on('error', error => console.error('[mqtt]', error.message))

  onFrameStatus(publishFrame)
  onHomeUpdate((update) => {
    if (update.kind === 'theme') publishTheme(update.theme)
  })

  return client
}
