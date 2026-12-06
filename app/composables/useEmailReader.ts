import type { Email, EmailBody } from '#shared/types/email'

// The message open in EmailReader (tap an inbox row). Holds a copy rather
// than an id: opening marks it read, which drops it from an "Unread"
// account's list while it's still on screen.
//
// Bodies are fetched once per message and kept for the page's life (a
// message never changes). `prefetch` starts the fetch when a finger lands
// on a row, so the text is usually there by the time the dialog opens.
const bodies = new Map<string, Promise<EmailBody>>()
const MAX_BODIES = 30

function loadBody(id: string): Promise<EmailBody> {
  let body = bodies.get(id)
  if (!body) {
    body = $fetch<EmailBody>('/api/email/body', { query: { id } }).then((result) => {
      // A server still running an older build (rebuilt but not restarted)
      // sends another shape; say so rather than crash the reader
      if (!Array.isArray(result?.messages) || result.messages.some(message => !Array.isArray(message.blocks))) throw { data: { message: 'The server is running an older version. Restart it to read emails here.' } }
      return result
    })
    body.catch(() => bodies.delete(id))
    bodies.set(id, body)
    if (bodies.size > MAX_BODIES) bodies.delete(bodies.keys().next().value!)
  }
  return body
}

export function useEmailReader() {
  const email = useState<Email | null>('email-reader', () => null)

  return {
    email,
    open: (message: Email) => { email.value = { ...message } },
    close: () => { email.value = null },
    prefetch: (message: Email) => { void loadBody(message.id).catch(() => {}) },
    loadBody,
  }
}
