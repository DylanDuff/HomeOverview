import type { SidePageKey } from '#shared/utils/sidePages'
import type { SolarIconName } from '~/utils/solarIcons'

// How each side panel page is labelled, on the panel's dots and in Settings.
// `setup` names the Settings section an integration page needs first (see
// PAGE_REQUIREMENTS in server/utils/sidePageConfig.ts); Panel pages links
// there while the page is hidden.
export interface SidePageDetails {
  label: string
  icon: SolarIconName
  setup?: { label: string, section: string }
}

export const SIDE_PAGE_DETAILS: Record<SidePageKey, SidePageDetails> = {
  home: { label: 'Home', icon: 'home-2' },
  lists: { label: 'Lists', icon: 'checklist-minimalistic' },
  email: { label: 'Email', icon: 'letter' },
  calendar: { label: 'Calendar', icon: 'calendar' },
  media: { label: 'Media', icon: 'clapperboard-play', setup: { label: 'Seerr, Sonarr or Radarr', section: 'media' } },
}
