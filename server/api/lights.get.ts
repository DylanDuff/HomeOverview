import type { Light } from '#shared/types/home'

// Initial load / manual refresh. Live changes arrive via /api/ha/stream.
export default cached(async (): Promise<Light[]> => {
  // Loads the registry, which names lights whose state has no friendly_name
  ensureHaLive()
  const states = await haFetch<HaState[]>('/api/states')
  return states.filter(s => s.entity_id.startsWith('light.')).map(toLight)
}, 5) // 5 seconds
