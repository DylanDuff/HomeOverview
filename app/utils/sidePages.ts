import type { SidePageKey } from '#shared/utils/sidePages'
import type { SolarIconName } from '~/utils/solarIcons'

// How each side panel page is labelled, on the panel's dots and in Settings
export const SIDE_PAGE_DETAILS: Record<SidePageKey, { label: string, icon: SolarIconName }> = {
  home: { label: 'Home', icon: 'home-2' },
  lists: { label: 'Lists', icon: 'checklist-minimalistic' },
  email: { label: 'Email', icon: 'letter' },
  calendar: { label: 'Calendar', icon: 'calendar' },
  requests: { label: 'Requests', icon: 'clapperboard-play' },
}
