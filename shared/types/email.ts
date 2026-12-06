import type { SenderLogo } from '#shared/utils/senderLogos'

// The inbox shown on the dashboard's Email page and counted in its header,
// synced from the household's IMAP accounts (Settings > Email).
export interface Email {
  // `<account id>:<UIDVALIDITY>:<UID>`, used to mark it read
  id: string
  subject: string
  from: string // "Name <address>" or just the address
  // A bundled logo for an authenticated well-known sender
  // (shared/utils/senderLogos.ts); initials otherwise
  logo?: SenderLogo
  // The start of the message, one line
  summary: string
  receivedAt?: string // ISO 8601
  account: string // The account's name from Settings
  // Unread here or in any copy
  unread: boolean
  // The same message (by Message-ID) delivered to other accounts too.
  // `account` is the first of them in Settings order; Mark as read marks
  // every unread copy.
  copies?: EmailCopy[]
}

// What the dashboard can change on a message (POST /api/email/edit):
// read / unread flip \Seen, archive moves it to the account's archive folder
export type EmailEdit = 'read' | 'unread' | 'archive'

export interface EmailCopy {
  id: string
  account: string
  unread: boolean
}

export interface EmailFeed {
  emails: Email[]
  // Account names in Settings order, so the page can group by account
  accounts: string[]
  // False until an account is added, so the page can say how to start
  configured: boolean
  generatedAt: string
}

// IMAP over TLS from the start (usually port 993), or upgraded with STARTTLS (143)
export type EmailSecurity = 'tls' | 'starttls'

// Which messages an account contributes: unread ones, or simply the latest
export type EmailShow = 'unread' | 'latest'

// What Settings sends to add or edit an account. The password may be left
// out when editing, which keeps the saved one.
export interface EmailAccountInput {
  label: string
  host: string
  port: number
  security: EmailSecurity
  username: string
  password?: string
  mailbox: string
  show: EmailShow
}

export interface EmailAccountStatus {
  state: 'connecting' | 'connected' | 'error'
  error?: string
  syncedAt?: string // ISO 8601, last successful sync
}

// An account as the page sees it: never the password
export interface EmailAccountView extends Omit<EmailAccountInput, 'password'> {
  id: string
  status: EmailAccountStatus
}

export interface EmailAccountsResponse {
  // False until NUXT_EMAIL_KEY is set; accounts can't be saved without it
  keyConfigured: boolean
  accounts: EmailAccountView[]
}

// A message's text for the reader (GET /api/email/body) as a short chat:
// the newest message last, and the replies quoted under it before it.
// Built server-side from the text/plain part (or the HTML one) so the page
// never renders mail HTML.
export interface EmailBody {
  messages: EmailThreadMessage[] // oldest first
  // Signatures, stray quotes or older messages were cut off
  trimmed: boolean
  // The newest message is too long: only its start is shown
  truncated: boolean
}

// One message in the thread. The newest has no name, address or date: it's
// the email's own sender (Email.from / receivedAt).
export interface EmailThreadMessage {
  name?: string
  address?: string
  date?: string // as the quote header wrote it, e.g. "Fri, 5 Dec 2026 at 7:12 pm"
  // Sent from one of the household's accounts
  mine: boolean
  // What they wrote, in reading order (server/utils/emailBody.ts)
  blocks: EmailBlock[]
}

// Mail formatting the reader keeps. Newlines inside a span are line breaks.
export type EmailBlock =
  | { kind: 'paragraph', spans: EmailSpan[] }
  | { kind: 'heading', spans: EmailSpan[] }
  // <ul>/<ol>, or plain lines starting "- ", "• ", "1. "
  | { kind: 'list', ordered: boolean, start?: number, items: EmailSpan[][] }
  // A data table (layout tables are flattened into text). `numeric`
  // marks columns of amounts, shown right aligned.
  | { kind: 'table', header?: EmailSpan[][], rows: EmailSpan[][][], numeric: boolean[] }
  // A divider: <hr>, or a line of ----- / =====
  | { kind: 'rule' }

export interface EmailSpan {
  text: string
  href?: string // http(s) only
  // A field name at the start of a line ("Qty:", "Order number:")
  label?: true
  strong?: true
  em?: true
}
