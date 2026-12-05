import type { EmailFeed } from '#shared/types/email'

// The inbox every dashboard shows: the household's IMAP accounts merged
// (imapSync.ts), newest first, minus hidden senders (emailSenders.ts).
// publishEmailFeed() pushes it on the live stream when it changes.

const MAX_EMAILS = 30
let lastPublished = ''

// wait: let accounts finish their first sync (up to a few seconds) so a
// freshly started server doesn't render an empty inbox
export async function currentEmailFeed({ wait = true } = {}): Promise<EmailFeed> {
  const [emails, hidden] = await Promise.all([getImapEmails({ wait }), getHiddenSenders()])
  return {
    emails: (emails ?? [])
      .filter(email => !hidden.includes(senderAddress(email.from)))
      .sort((a, b) => (b.receivedAt ?? '').localeCompare(a.receivedAt ?? ''))
      .slice(0, MAX_EMAILS),
    configured: emails !== null,
    generatedAt: new Date().toISOString(),
  }
}

export async function publishEmailFeed(): Promise<void> {
  const feed = await currentEmailFeed({ wait: false })
  const fingerprint = JSON.stringify([feed.emails, feed.configured])
  if (fingerprint === lastPublished) return
  lastPublished = fingerprint
  publishHomeUpdate({ kind: 'emails', feed })
}
