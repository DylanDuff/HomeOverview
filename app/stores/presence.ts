import type { Presence } from '#shared/types/kiosk'

// People and motion/occupancy sensors from Home Assistant, via the live
// stream. Drives "dim when away" (plugins/kiosk.client.ts).
export const usePresenceStore = defineStore('presence', () => {
  const entries = ref<Presence[]>([])

  function applyPresence(presence: Presence) {
    entries.value = upsertBy(entries.value, presence, 'entityId')
  }

  return {
    entries,
    applyPresence,
    isPresent: (entityId: string) => entries.value.find(entry => entry.entityId === entityId)?.present,
  }
})
