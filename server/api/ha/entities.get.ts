import type { PanelCandidate } from '#shared/types/home'

// Everything the side panel could show, for the Settings picker. Comes from
// the live connection, so it's empty for a moment after a server start.
export default defineEventHandler((): PanelCandidate[] => {
  ensureHaLive()
  return haPanelCandidates()
})
