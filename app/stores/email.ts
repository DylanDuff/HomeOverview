import type { Email, EmailEdit, EmailFeed } from '#shared/types/email'

export const useEmailStore = defineStore('email', () => {
  const app = useAppStore()
  const request = useFetch<EmailFeed>(() => `/api/email?_v=${app.bust}`)
  const { data, status, error } = request

  // Live: the inbox changed on a mail server, or another screen acted on it
  function applyEmails(feed: EmailFeed) {
    data.value = feed
  }

  // Edits act optimistically; the server's live update then settles the list
  // (e.g. an "Unread" account drops the message entirely)
  function update(change: (emails: Email[]) => Email[]) {
    if (data.value) data.value = { ...data.value, emails: change(data.value.emails) }
  }

  // Applied to every copy that needs it (read: the unread ones; unread: the
  // read ones), so a message sent to two accounts
  // reads as read (or unread, or archived) on both
  async function edit(email: Email, change: EmailEdit) {
    const copies = [email, ...(email.copies ?? [])]
    const ids = copies.filter(copy => change === 'archive' || copy.unread === (change === 'read')).map(copy => copy.id)
    if (change === 'archive') {
      update(emails => emails.filter(item => item.id !== email.id))
    }
    else {
      const unread = change === 'unread'
      update(emails => emails.map(item => (item.id === email.id
        ? { ...item, unread, copies: item.copies?.map(copy => ({ ...copy, unread })) }
        : item)))
    }
    await Promise.all(ids.map(id => $fetch('/api/email/edit', { method: 'POST', body: { id, edit: change } })))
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
    // Pull to refresh: re-read every mailbox now
    refresh: () => fetchFresh(data, '/api/email'),
    edit,
    markRead: (email: Email) => edit(email, 'read'),
    hideSender,
    data,
    emails: computed(() => data.value?.emails ?? []),
    accounts: computed(() => data.value?.accounts ?? []),
    configured: computed(() => data.value?.configured ?? false),
    pending: computed(() => status.value === 'pending'),
    error,
  }
})
