import type { Light, LightColor } from '#shared/types/home'

export type { Light, LightColor }

export const useLightsStore = defineStore('lights', () => {
  const app = useAppStore()
  const request = useFetch<Light[]>(() => `/api/lights?_v=${app.bust}`)
  const { data: lights, status } = request
  const optimistic = ref(new Map<string, 'on' | 'off'>())
  // Percent values sent but not yet confirmed, so the tile follows the slider
  const optimisticBrightness = ref(new Map<string, number>())

  function effectiveState(light: Light): boolean {
    return (optimistic.value.get(light.entityId) ?? light.state) === 'on'
  }

  // 0–100. Off reads as 0; on without a reported level reads as 100
  function brightnessOf(light: Light): number {
    const pending = optimisticBrightness.value.get(light.entityId)
    if (pending !== undefined) return pending
    if (!effectiveState(light)) return 0
    return light.brightness === null ? 100 : Math.round((light.brightness / 255) * 100)
  }

  async function setBrightness(light: Light, percent: number) {
    const next: 'on' | 'off' = percent > 0 ? 'on' : 'off'
    optimisticBrightness.value.set(light.entityId, percent)
    optimistic.value.set(light.entityId, next)
    try {
      await $fetch('/api/lights', { method: 'POST', body: { entityId: light.entityId, brightness: percent } })
      const found = lights.value?.find(l => l.entityId === light.entityId)
      if (found) {
        found.state = next
        found.brightness = percent > 0 ? Math.round((percent / 100) * 255) : null
      }
    }
    finally {
      // A drag sends several values; only clear if no newer one has replaced this
      if (optimisticBrightness.value.get(light.entityId) === percent) {
        optimisticBrightness.value.delete(light.entityId)
        optimistic.value.delete(light.entityId)
      }
    }
  }

  // Turns the light on if it's off. `preview` is the swatch's colour, shown
  // on the tile until HA reports the real one.
  async function setColor(light: Light, color: LightColor, preview: [number, number, number]) {
    await $fetch('/api/lights', { method: 'POST', body: { entityId: light.entityId, ...color } })
    const found = lights.value?.find(l => l.entityId === light.entityId)
    if (!found) return
    found.state = 'on'
    found.rgb = preview
    if ('colorTempKelvin' in color) Object.assign(found, { colorMode: 'color_temp', colorTempKelvin: color.colorTempKelvin })
    else if ('hue' in color) Object.assign(found, { colorMode: 'hs', hue: color.hue })
    else found.colorMode = 'white'
  }

  async function toggle(light: Light) {
    const next: 'on' | 'off' = light.state === 'on' ? 'off' : 'on'
    optimistic.value.set(light.entityId, next)
    try {
      await $fetch('/api/lights', { method: 'POST', body: { entityId: light.entityId } })
      const found = lights.value?.find(l => l.entityId === light.entityId)
      if (found) found.state = next
    }
    finally {
      optimistic.value.delete(light.entityId)
    }
  }

  function applyLight(light: Light) {
    lights.value = upsertBy(lights.value, light, 'entityId')
  }

  return {
    // Awaited once in app.vue so SSR renders with data (see there)
    ready: () => request,
    // Live updates from /api/ha/stream (plugins/haLive.client.ts)
    applyLight,
    lights,
    pending: computed(() => status.value === 'pending'),
    effectiveState,
    brightnessOf,
    setBrightness,
    setColor,
    toggle,
  }
})
