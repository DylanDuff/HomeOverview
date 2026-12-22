import { DEFAULT_THEME, isThemeId, themeBackdrop, type ThemeId } from '#shared/types/theme'
import { resolveColours, themeColourStyle, type ColourSet, type SavedThemeColours } from '#shared/utils/themeColours'
import { THEME_DETAILS } from '~/utils/themes'

// The household theme (server/utils/themeConfig.ts). Fetched during SSR so
// the first paint already has it; live changes arrive via applyTheme().
// app.vue puts the id on <html data-theme> and draws the theme's backdrop
// (sky, background photo or none).
export const useThemeStore = defineStore('theme', () => {
  const request = useFetch<ThemeId>('/api/theme', { key: 'theme' })
  const { data } = request
  const coloursRequest = useFetch<SavedThemeColours>('/api/theme-colours', { key: 'theme-colours' })
  const { data: savedColours } = coloursRequest

  const theme = computed<ThemeId>(() => (isThemeId(data.value) ? data.value : DEFAULT_THEME))
  const details = computed(() => THEME_DETAILS[theme.value])
  // What's drawn behind the page: the sky, the background photo, or nothing
  const backdrop = computed(() => themeBackdrop(theme.value))

  // The theme's own colours as the household set them, {} if it has none,
  // and the inline style that puts them on <html>
  const colours = computed(() => resolveColours(theme.value, savedColours.value?.[theme.value]))
  const colourStyle = computed(() => themeColourStyle(theme.value, colours.value))

  // Changes that already happened on the server (live stream)
  function applyTheme(id: ThemeId) {
    data.value = id
  }
  function applyColours(saved: SavedThemeColours) {
    savedColours.value = saved
  }

  // Recolour the current theme on every dashboard. Same as setTheme below:
  // applies at once, reverts if the save fails.
  async function setColours(next: ColourSet): Promise<boolean> {
    const previous = savedColours.value
    const id = theme.value
    savedColours.value = { ...previous, [id]: next }
    try {
      savedColours.value = await $fetch<SavedThemeColours>('/api/theme-colours', { method: 'PUT', body: { theme: id, colours: next } })
      return true
    }
    catch {
      savedColours.value = previous
      return false
    }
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

  return {
    theme, details, backdrop, colours, colourStyle,
    applyTheme, setTheme, applyColours, setColours,
    ready: () => Promise.all([request, coloursRequest]),
  }
})
