import type { BackdropPhoto } from '#shared/types/backdrop'

// The household's background photo (server/utils/backdrop.ts), drawn by
// PhotoBackdrop under any theme whose backdrop is 'photo'. Live changes
// (settings saved, topic rotation) arrive via applyPhoto().
export const useBackdropStore = defineStore('backdrop', () => {
  const request = useFetch<BackdropPhoto | null>('/api/backdrop', { key: 'backdrop' })
  const { data } = request

  function applyPhoto(photo: BackdropPhoto | null) {
    data.value = photo
  }

  return { photo: computed(() => data.value ?? null), applyPhoto, refresh: request.refresh, ready: () => request }
})
