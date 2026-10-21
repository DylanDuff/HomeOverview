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
  const { data, status, error } = useFetch<EmailData>(() => `/api/email?_v=${app.bust}`)

  return {
    data,
    pending: computed(() => status.value === 'pending'),
    error,
  }
})
