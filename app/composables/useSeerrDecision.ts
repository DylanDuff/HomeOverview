import type { SeerrDecision, SeerrRequest } from '#shared/types/seerr'

// Approve / decline one Seerr request, with a busy flag and a readable
// error. Shared by the list row and its long-press menu. `onDone` runs
// after a success (the menu closes).
export function useSeerrDecision(request: () => SeerrRequest, onDone?: () => void) {
  const store = useSeerrStore()
  const busy = ref(false)
  const error = ref<string | null>(null)

  async function decide(decision: SeerrDecision) {
    busy.value = true
    error.value = null
    try {
      await store.decide(request(), decision)
      onDone?.()
    }
    catch (failure) {
      error.value = (failure as { data?: { message?: string } }).data?.message ?? 'That didn\'t work. Try again.'
    }
    finally {
      busy.value = false
    }
  }

  return { busy, error, decide }
}
