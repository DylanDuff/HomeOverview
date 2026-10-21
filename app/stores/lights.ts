import type { Light } from '~/server/api/lights.get'

export type { Light }

export const useLightsStore = defineStore('lights', () => {
  const app = useAppStore()
  const request = useFetch<Light[]>(() => `/api/lights?_v=${app.bust}`)
  const { data: lights, status } = request
  const optimistic = ref(new Map<string, 'on' | 'off'>())

  function effectiveState(light: Light): boolean {
    return (optimistic.value.get(light.entityId) ?? light.state) === 'on'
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

  return {
    // Awaited once in app.vue so SSR renders with data (see there)
    ready: () => request,
    lights,
    pending: computed(() => status.value === 'pending'),
    effectiveState,
    toggle,
  }
})
