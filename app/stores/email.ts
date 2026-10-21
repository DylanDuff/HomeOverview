export interface EmailAction {
  id: string
  title: string
  desc: string
  sender: string
  action: 'ARCHIVE' | 'KEEP'
  labels: string[]
  reason: string
}

export interface EmailData {
  actions: EmailAction[]
  summary: string
}

export const useEmailStore = defineStore('email', () => {
  const app = useAppStore()
  const request = useFetch<EmailData>(() => `/api/email?_v=${app.bust}`)
  const { data, status, error } = request

  return {
    // Awaited once in app.vue so SSR renders with data (see there)
    ready: () => request,
    data,
    pending: computed(() => status.value === 'pending'),
    error,
  }
})
