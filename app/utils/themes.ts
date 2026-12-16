import type { ThemeId } from '#shared/types/theme'

export interface ThemeDetails {
  label: string
  hint: string
  // Stylesheet for a typeface beyond Figtree (self-hosted in public/fonts/),
  // loaded only while the theme is on
  font?: string
}

// Display details per theme; colours live in CSS (app/assets/css/themes/),
// what's drawn behind the page in themeBackdrop() (shared/types/theme.ts)
export const THEME_DETAILS: Record<ThemeId, ThemeDetails> = {
  default: { label: 'Sky', hint: 'Live sky that follows the time and weather.' },
  ink: { label: 'Ink', hint: 'Soft charcoal ink on warm paper. No animation, lightest on the frame.' },
  paper: { label: 'Paper', hint: 'Warm paper with rounded cards and a little colour: butter for lights, cornflower for media, coral for today.' },
  linen: { label: 'Linen', hint: 'Oat and sand on a woven texture, softer contrast. Calm and light on the frame.' },
  night: { label: 'Night', hint: 'Near-black with dim amber text, so the screen doesn\'t light up the room.' },
  bauhaus: {
    label: 'Bauhaus',
    hint: 'Flat red, yellow and blue, heavy black rules and big geometric type. Reads from across the room.',
    font: '/fonts/jost.css',
  },
  gallery: { label: 'Gallery', hint: 'Your background photo, full screen, with the dashboard laid over it.' },
  christmas: {
    label: 'Christmas',
    hint: 'Pine green with cranberry and gold, a string of lights and falling snow. The snow holds still on the wall frame and in Fast performance mode.',
    font: '/fonts/playfair-display.css',
  },
}

