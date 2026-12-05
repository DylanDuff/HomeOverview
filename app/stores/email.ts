import type { Email, EmailFeed } from '#shared/types/email'

export const useEmailStore = defineStore('email', () => {
  const app = useAppStore()
  const request = useFetch<EmailFeed>(() => `/api/email?_v=${app.bust}`)
  const { data, status, error } = request

  // Live: the inbox changed on a mail server, or another screen acted on it
  function applyEmails(feed: EmailFeed) {
    data.value = feed
  }

  // Both act optimistically; the server's live update then settles the list
  // (e.g. an "Unread" account drops the message entirely)
  function update(change: (emails: Email[]) => Email[]) {
    if (data.value) data.value = { ...data.value, emails: change(data.value.emails) }
  }

  async function markRead(email: Email) {
    update(emails => emails.map(item => (item.id === email.id ? { ...item, unread: false } : item)))
    await $fetch('/api/email/read', { method: 'POST', body: { id: email.id } })
  }

  async function hideSender(email: Email) {
    const address = senderAddress(email.from)
    update(emails => emails.filter(item => senderAddress(item.from) !== address))
    await $fetch('/api/email/hidden', { method: 'POST', body: { address, hidden: true } })
  }

  return {
    // Awaited once in app.vue so SSR renders with data (see there)
    ready: () => request,
    applyEmails,
    markRead,
    hideSender,
    data,
    emails: computed(() => data.value?.emails ?? []),
    configured: computed(() => data.value?.configured ?? false),
    pending: computed(() => status.value === 'pending'),
    error,
  }
})
