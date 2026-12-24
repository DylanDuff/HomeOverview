import type { ThemeId } from '#shared/types/theme'
import type { SolarIconName } from '~/utils/solarIcons'

export interface ThemeDetails {
  label: string
  hint: string
  // Stylesheet for a typeface beyond Figtree (self-hosted in public/fonts/),
  // loaded only while the theme is on
  font?: string
  // Icons this theme swaps for its own (AppIcon applies it), e.g. a star
  // for lights in Christmas. Both names must be in SOLAR_ICONS. To draw
  // icons of its own instead, add app/assets/icons/<theme>/<icon>.svg
  // (docs/themes.md#theme-icons)
  icons?: Partial<Record<SolarIconName, SolarIconName>>
}

// Display details per theme; colours live in CSS (app/assets/css/themes/),
// what's drawn behind the page in themeBackdrop() (shared/types/theme.ts)
export const THEME_DETAILS: Record<ThemeId, ThemeDetails> = {
  default: { label: 'Sky', hint: 'Live sky that follows the time and weather.' },
  ink: {
    label: 'Ink',
    hint: 'A newspaper in charcoal on warm paper: a masthead, your next event as the headline and the news in columns.',
    font: '/fonts/newsreader.css',
  },
  paper: {
    label: 'Paper',
    hint: 'A desk under a cut-paper landscape that follows the daylight: a tear-off calendar, sticky notes, an index card and news clippings.',
    font: '/fonts/shantell-sans.css',
  },
  linen: {
    label: 'Linen',
    hint: 'Embroidery on oat linen: the weather in a hoop, the day as a line of stitches, and lights as sewn-on buttons.',
    font: '/fonts/cormorant-garamond.css',
  },
  night: {
    label: 'Night',
    hint: 'A luminous clock face with your events around its rim, in dim amber on near-black so the screen doesn\'t light up the room.',
    font: '/fonts/barlow.css',
  },
  bauhaus: {
    label: 'Bauhaus',
    hint: 'A poster, edge to edge: red, yellow and blue blocks, heavy black rules, weather in shapes and a clock you can read from across the room.',
    font: '/fonts/jost.css',
  },
  gallery: { label: 'Gallery', hint: 'Your background photo, full screen, with the dashboard laid over it.' },
  christmas: {
    label: 'Christmas',
    hint: 'An advent calendar that opens a door a day, a countdown to Christmas Day, the lights as baubles, a twinkling garland and falling snow. The lights and snow hold still on the wall frame and in Fast performance mode.',
    font: '/fonts/playfair-display.css',
    icons: {
      'lightbulb': 'star-shine',
      'moon': 'moon-stars',
      'cloud-snowfall': 'snowflake',
    },
  },
  hud: {
    label: 'HUD',
    hint: 'A film-style instrument screen: a large pixel clock over small all-capitals tables, thin line work, a timeline of today along the top, and colours you choose.',
    font: '/fonts/geist.css',
  },
}

