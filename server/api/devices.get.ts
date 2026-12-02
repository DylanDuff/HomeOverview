import type { Device } from '#shared/types/home'

// Initial load / manual refresh. Live changes arrive via /api/ha/stream.
export default cached(async (): Promise<Device[]> => {
  ensureHaLive()
  const states = await haFetch<HaState[]>('/api/states')
  return states.filter(isDeviceEntity).map(toDevice)
}, 5) // 5 seconds
