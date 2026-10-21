import type { PublishedSummary, Summary } from '#shared/types/summary'
import { SUMMARY_SCENARIOS, isSummaryScenario, type SummaryScenario } from '#shared/utils/summaryScenarios'

export const useUpdatesStore = defineStore('updates', () => {
  const app = useAppStore()
  // Dummy-data scenario: ?summary=<name> on the page, else the API's
  // time-of-day default. nextScenario() cycles from whatever is showing.
  const requestedScenario = useRoute().query.summary
  const scenario = ref<SummaryScenario | undefined>(isSummaryScenario(requestedScenario) ? requestedScenario : undefined)
  const request = useFetch<Summary & { scenario?: SummaryScenario, generatedAt?: string }>('/api/updates', {
    query: { _v: computed(() => app.bust), summary: scenario },
  })
  const { data, status, error } = request

  function nextScenario() {
    const current = SUMMARY_SCENARIOS.indexOf(data.value?.scenario ?? SUMMARY_SCENARIOS[0])
    scenario.value = SUMMARY_SCENARIOS[(current + 1) % SUMMARY_SCENARIOS.length]
  }

  // Live: an agent just published a new summary
  function applySummary(summary: PublishedSummary) {
    scenario.value = undefined
    data.value = summary
  }

  return {
    applySummary,
    // Awaited once in app.vue so SSR renders with data (see there)
    ready: () => request,
    data,
    pending: computed(() => status.value === 'pending'),
    error,
    nextScenario,
  }
})
