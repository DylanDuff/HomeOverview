// Every Solar icon the app uses, without the style suffix. AppIcon appends
// -linear / -bold, so both variants of each name must exist in the set.
// Kept as a typed list so a typo is a type error rather than a blank icon.
// modules/solarIconCss.ts puts every one (both styles) in the page's CSS,
// so no icon is fetched or styled at runtime the first time it shows.
export const SOLAR_ICONS = [
  'add',
  'alt-arrow-down',
  'alt-arrow-left',
  'alt-arrow-right',
  'alt-arrow-up',
  'archive',
  'arrow-right',
  'calendar',
  'check',
  'check-circle',
  'checklist-minimalistic',
  'clapperboard-play',
  'close',
  'close-circle',
  'cloud',
  'cloud-bolt',
  'cloud-rain',
  'cloud-snowfall',
  'cloud-sun-2',
  'cloudy-moon',
  'danger-circle',
  'document-text',
  'eye-closed',
  'feed',
  'fire',
  'gallery',
  'home-2',
  'info-circle',
  'letter',
  'letter-unread',
  'lightbulb',
  'magic-stick-3',
  'magnifier',
  'minus',
  'monitor',
  'moon',
  'pallete-2',
  'pen',
  'posts-carousel-horizontal',
  'play',
  'power',
  'qr-code',
  'record',
  'refresh',
  'restart',
  'settings',
  'snowflake',
  'stopwatch',
  'square-arrow-right-up',
  'sun-2',
  'temperature',
  'trash-bin-minimalistic',
  'tuning-2',
  'tv',
  'upload',
  'videocamera-record',
  'volume-cross',
  'volume-loud',
  'waterdrop',
  'wind',
  'window-frame',
] as const

export type SolarIconName = typeof SOLAR_ICONS[number]

const SOLAR_ICON_SET = new Set<string>(SOLAR_ICONS)

// Whether the name's CSS ships with the page (so AppIcon can skip <Icon>)
export function isSolarIcon(name: string): name is SolarIconName {
  return SOLAR_ICON_SET.has(name)
}
