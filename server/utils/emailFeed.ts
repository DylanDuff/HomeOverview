import type { Email, EmailFeed } from '#shared/types/email'
import type { ImapEmail } from './imapSync'

// The inbox every dashboard shows: the household's IMAP accounts merged
// (imapSync.ts), one entry per message, newest first, minus hidden senders
// (emailSenders.ts). publishEmailFeed() pushes it on the live stream when
// it changes.

const MAX_EMAILS = 30
let lastPublished = ''

// wait: let accounts finish their first sync (up to a few seconds) so a
// freshly started server doesn't render an empty inbox
export async function currentEmailFeed({ wait = true } = {}): Promise<EmailFeed> {
  const [emails, hidden, accounts] = await Promise.all([getImapEmails({ wait }), getHiddenSenders(), getEmailAccounts()])
  const order = [...new Set(accounts.map(account => account.label))]
  return {
    emails: mergeCopies((emails ?? []).filter(email => !hidden.includes(senderAddress(email.from))), order)
      .sort((a, b) => (b.receivedAt ?? '').localeCompare(a.receivedAt ?? ''))
      .slice(0, MAX_EMAILS),
    accounts: order,
    configured: emails !== null,
    generatedAt: new Date().toISOString(),
  }
}

// One message delivered to several accounts (same Message-ID) becomes one
// entry under the first of them in Settings order, the rest as `copies`.
// Messages without a Message-ID are never merged.
function mergeCopies(emails: ImapEmail[], order: string[]): Email[] {
  const rank = (email: ImapEmail) => order.indexOf(email.account)
  const groups = new Map<string, ImapEmail[]>()
  for (const email of emails) {
    const key = email.messageId ?? email.id
    groups.set(key, [...(groups.get(key) ?? []), email])
  }
  return [...groups.values()].map((group) => {
    group.sort((a, b) => rank(a) - rank(b))
    const { messageId: _, ...first } = group[0]!
    const rest = group.slice(1)
    if (!rest.length) return first
    return {
      ...first,
      unread: group.some(email => email.unread),
      copies: rest.map(({ id, account, unread }) => ({ id, account, unread })),
    }
  })
}

export async function publishEmailFeed(): Promise<void> {
  const feed = await currentEmailFeed({ wait: false })
  const fingerprint = JSON.stringify([feed.emails, feed.accounts, feed.configured])
  if (fingerprint === lastPublished) return
  lastPublished = fingerprint
  publishHomeUpdate({ kind: 'emails', feed })
}
