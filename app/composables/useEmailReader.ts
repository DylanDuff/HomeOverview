import type { Email } from '#shared/types/email'

// The message open in EmailReader (tap an inbox row). Holds a copy rather
// than an id: opening marks it read, which drops it from an "Unread"
// account's list while it's still on screen.
export function useEmailReader() {
  const email = useState<Email | null>('email-reader', () => null)

  return {
    email,
    open: (message: Email) => { email.value = { ...message } },
    close: () => { email.value = null },
  }
}
