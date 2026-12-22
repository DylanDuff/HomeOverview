import { THEMES, type ThemeId } from '#shared/types/theme'

// Colours a theme lets the household change (Settings > Appearance), with
// ready-made sets. Each slot drives one "r, g, b" token that the theme's CSS
// builds everything else from; app.vue writes the chosen values onto <html>,
// over the theme's block. To give another theme its own, add an entry to
// THEME_COLOURS and use the tokens in its CSS. docs/themes.md#theme-colours

export interface ThemeColourSlot {
  key: string
  label: string
  hint: string
  // CSS custom property set to "r, g, b"
  token: string
}

// '#rrggbb' per slot key
export type ColourSet = Record<string, string>

export interface ThemeColourPreset {
  key: string
  label: string
  colours: ColourSet
}

export interface ThemeColourOptions {
  slots: ThemeColourSlot[]
  // The first is the theme's default. Each names every slot
  presets: [ThemeColourPreset, ...ThemeColourPreset[]]
}

// What the household chose, per theme; a theme left out uses its default
export type SavedThemeColours = Partial<Record<ThemeId, ColourSet>>

// The slot that sits behind everything, so it also decides whether native
// inputs and the article reader render light or dark
const BACKGROUND_SLOT = 'background'

const THEME_COLOURS: Partial<Record<ThemeId, ThemeColourOptions>> = {
  hud: {
    slots: [
      { key: 'text', label: 'Text', hint: 'Type, icons and resting tiles.', token: '--ink-rgb' },
      { key: 'active', label: 'Active', hint: 'Anything on or coming up soon.', token: '--hud-active-rgb' },
      { key: 'lines', label: 'Lines', hint: 'Rules, tile edges and brackets.', token: '--hud-line-rgb' },
      { key: BACKGROUND_SLOT, label: 'Background', hint: 'Behind everything.', token: '--inverse-rgb' },
    ],
    presets: [
      hudPreset('ember', 'Ember', '#ff6a2c', '#080706'),
      hudPreset('amber', 'Amber', '#ffb52e', '#080704'),
      hudPreset('phosphor', 'Phosphor', '#5fe07a', '#050806'),
      hudPreset('ice', 'Ice', '#8fd8ff', '#05080b'),
      hudPreset('mono', 'Mono', '#e8ece9', '#070808'),
      hudPreset('blueprint', 'Blueprint', '#e6eeff', '#12307e'),
      hudPreset('specimen', 'Specimen', '#74dc80', '#060806', { active: '#ffb52e', lines: '#e0342a' }),
      hudPreset('grid', 'Grid', '#ffc27a', '#080505', { active: '#ff3b2f', lines: '#ff3b2f' }),
    ],
  },
}

// One colour throughout unless told otherwise
function hudPreset(key: string, label: string, text: string, background: string, others: ColourSet = {}): ThemeColourPreset {
  return { key, label, colours: { text, active: text, lines: text, background, ...others } }
}

export function themeColourOptions(theme: ThemeId): ThemeColourOptions | null {
  return THEME_COLOURS[theme] ?? null
}

export const COLOURED_THEMES = THEMES.filter(theme => THEME_COLOURS[theme])

const HEX = /^#[\da-f]{6}$/i
export const isHexColour = (value: unknown): value is string => typeof value === 'string' && HEX.test(value)

// Every slot filled: what was saved where it's valid, else the default
export function resolveColours(theme: ThemeId, saved: Record<string, unknown> | null | undefined): ColourSet {
  const options = themeColourOptions(theme)
  if (!options) return {}
  return Object.fromEntries(options.slots.map(({ key }) => {
    const value = saved?.[key]
    return [key, isHexColour(value) ? value.toLowerCase() : options.presets[0].colours[key]!]
  }))
}

export function matchingPreset(theme: ThemeId, colours: ColourSet): ThemeColourPreset | undefined {
  return themeColourOptions(theme)?.presets.find(preset =>
    Object.entries(preset.colours).every(([key, value]) => colours[key] === value))
}

const channels = (hex: string) => [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16)) as [number, number, number]

function isLight(hex: string): boolean {
  const [red, green, blue] = channels(hex)
  return (red * 299 + green * 587 + blue * 114) / 1000 > 140
}

// Inline style for <html>: the theme's colour tokens, or undefined if it has none
export function themeColourStyle(theme: ThemeId, colours: ColourSet): string | undefined {
  const options = themeColourOptions(theme)
  if (!options) return undefined
  const tokens = options.slots.map(({ key, token }) => `${token}: ${channels(colours[key]!).join(', ')}`)
  const background = colours[BACKGROUND_SLOT]
  if (background) tokens.push(`--color-scheme: ${isLight(background) ? 'light' : 'dark'}`)
  return tokens.join('; ')
}
