import type { ThemeId } from '#shared/types/theme'

export interface ThemeDetails {
  label: string
  hint: string
  // Render the animated sky (WebGL). Off = flat --page-bg, and no GPU work
  sky: boolean
}

// Display details per theme; colours live in CSS (app/assets/css/themes/)
export const THEME_DETAILS: Record<ThemeId, ThemeDetails> = {
  default: { label: 'Sky', hint: 'Live sky that follows the time and weather.', sky: true },
  paper: { label: 'Paper', hint: 'Soft charcoal ink on warm paper. No animation, lightest on the frame.', sky: false },
}
