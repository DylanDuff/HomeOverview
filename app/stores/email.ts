import type { EmailFeed } from '#shared/types/email'

export const useEmailStore = defineStore('email', () => {
  const app = useAppStore()
  const request = useFetch<EmailFeed>(() => `/api/email?_v=${app.bust}`)
  const { data, status, error } = request

  // Live: an agent just published a new list
  function applyEmails(feed: EmailFeed) {
    data.value = feed
  }

  return {
    // Awaited once in app.vue so SSR renders with data (see there)
    ready: () => request,
    applyEmails,
    data,
    emails: computed(() => data.value?.emails ?? []),
    pending: computed(() => status.value === 'pending'),
    error,
  }
})
