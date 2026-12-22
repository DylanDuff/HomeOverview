import type { SettingsButton } from '#shared/types/home'

// Whether the dashboard shows its settings button, for the whole household
// (server/utils/settingsButtonConfig.ts). Fetched during SSR so a hidden
// button never flashes; live changes arrive via applyVisible().
export const useSettingsButtonStore = defineStore('settingsButton', () => {
  const request = useFetch<SettingsButton>('/api/settings-button', { key: 'settings-button' })
  const { data } = request

  const visible = computed(() => data.value?.visible ?? true)

  // A change that already happened on the server (live stream)
  function applyVisible(next: boolean) {
    data.value = { visible: next }
  }

  // Applies here at once; reverts if the save fails
  async function setVisible(next: boolean): Promise<boolean> {
    const previous = visible.value
    applyVisible(next)
    try {
      data.value = await $fetch<SettingsButton>('/api/settings-button', { method: 'PUT', body: { visible: next } })
      return true
    }
    catch {
      applyVisible(previous)
      return false
    }
  }

  return { visible, applyVisible, setVisible, ready: () => request }
})
