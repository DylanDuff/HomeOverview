// Senders hidden from the dashboard's inbox (long press > Hide). Household-
// wide, stored as lower-case addresses in the `config` mount. Hiding only
// affects the dashboard: the mailbox itself is untouched. Unhide in
// Settings > Email.

const STORAGE_KEY = 'email-hidden-senders'
const MAX_HIDDEN = 200

export async function getHiddenSenders(): Promise<string[]> {
  return (await useStorage('config').getItem<string[]>(STORAGE_KEY)) ?? []
}

export async function setSenderHidden(address: string, hidden: boolean): Promise<string[]> {
  const key = senderAddress(address)
  if (!key) throw createError({ statusCode: 400, message: 'No sender address.' })
  const current = (await getHiddenSenders()).filter(sender => sender !== key)
  const next = hidden ? [key, ...current].slice(0, MAX_HIDDEN) : current
  await useStorage('config').setItem(STORAGE_KEY, next)
  await publishEmailFeed()
  return next
}
