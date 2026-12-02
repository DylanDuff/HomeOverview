import type { Device, DeviceAction } from '#shared/types/home'
import { expectedActive, tapAction } from '#shared/utils/devices'

export type { Device }

// Switches, fans, covers, climate, scenes and scripts (see DEVICE_DOMAINS).
// Lights and the TV have their own stores.
export const useDevicesStore = defineStore('devices', () => {
  const app = useAppStore()
  const request = useFetch<Device[]>(() => `/api/devices?_v=${app.bust}`)
  const { data: devices } = request
  // Pressed but not yet confirmed by HA
  const optimistic = ref(new Map<string, boolean>())

  const byId = computed(() => new Map((devices.value ?? []).map(device => [device.entityId, device])))

  function isActive(device: Device): boolean {
    return optimistic.value.get(device.entityId) ?? device.active
  }

  function send(device: Device, action: DeviceAction, value?: number | string) {
    return $fetch('/api/devices', { method: 'POST', body: { entityId: device.entityId, action, value } })
  }

  async function tap(device: Device) {
    const action = tapAction(device)
    const next = expectedActive(device, action)
    optimistic.value.set(device.entityId, next)
    try {
      await send(device, action)
      // Hold the new state until the live stream confirms it (scenes don't stay on)
      const found = byId.value.get(device.entityId)
      if (found) found.active = device.domain === 'scene' ? false : next
    }
    finally {
      optimistic.value.delete(device.entityId)
    }
  }

  async function setTemperature(device: Device, temperature: number) {
    const found = byId.value.get(device.entityId)
    if (found?.climate) found.climate.target = temperature
    await send(device, 'set_temperature', temperature)
  }

  async function setHvacMode(device: Device, mode: string) {
    const found = byId.value.get(device.entityId)
    if (found) {
      found.state = mode
      found.active = mode !== 'off'
    }
    await send(device, 'set_hvac_mode', mode)
  }

  function applyDevice(device: Device) {
    devices.value = upsertBy(devices.value, device, 'entityId')
  }

  return {
    // Awaited once in app.vue so SSR renders with data (see there)
    ready: () => request,
    // Live updates from /api/ha/stream (plugins/haLive.client.ts)
    applyDevice,
    devices,
    byId,
    isActive,
    tap,
    setTemperature,
    setHvacMode,
  }
})
