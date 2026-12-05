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

  // Every unread copy, so a message sent to two accounts reads as read on both
  async function markRead(email: Email) {
    const ids = [email, ...(email.copies ?? [])].filter(copy => copy.unread).map(copy => copy.id)
    update(emails => emails.map(item => (item.id === email.id
      ? { ...item, unread: false, copies: item.copies?.map(copy => ({ ...copy, unread: false })) }
      : item)))
    await Promise.all(ids.map(id => $fetch('/api/email/read', { method: 'POST', body: { id } })))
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
    accounts: computed(() => data.value?.accounts ?? []),
    configured: computed(() => data.value?.configured ?? false),
    pending: computed(() => status.value === 'pending'),
    error,
  }
})
