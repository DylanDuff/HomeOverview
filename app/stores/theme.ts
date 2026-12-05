import { DEFAULT_THEME, isThemeId, themeBackdrop, type ThemeId } from '#shared/types/theme'
import { THEME_DETAILS } from '~/utils/themes'

// The household theme (server/utils/themeConfig.ts). Fetched during SSR so
// the first paint already has it; live changes arrive via applyTheme().
// app.vue puts the id on <html data-theme> and draws the theme's backdrop
// (sky, background photo or none).
export const useThemeStore = defineStore('theme', () => {
  const request = useFetch<ThemeId>('/api/theme', { key: 'theme' })
  const { data } = request

  const theme = computed<ThemeId>(() => (isThemeId(data.value) ? data.value : DEFAULT_THEME))
  const details = computed(() => THEME_DETAILS[theme.value])
  // What's drawn behind the page: the sky, the background photo, or nothing
  const backdrop = computed(() => themeBackdrop(theme.value))

  // A change that already happened on the server (live stream)
  function applyTheme(id: ThemeId) {
    data.value = id
  }

  // Switch every dashboard. Applies here at once; reverts if the save fails.
  async function setTheme(id: ThemeId): Promise<boolean> {
    if (!isThemeId(id)) return false
    const previous = theme.value
    data.value = id
    try {
      data.value = await $fetch<ThemeId>('/api/theme', { method: 'PUT', body: { theme: id } })
      return true
    }
    catch {
      data.value = previous
      return false
    }
  }

  return { theme, details, backdrop, applyTheme, setTheme, ready: () => request }
})
