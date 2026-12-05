// The inbox shown on the dashboard's Email page and counted in its header,
// synced from the household's IMAP accounts (Settings > Email).
export interface Email {
  // `<account id>:<UIDVALIDITY>:<UID>`, used to mark it read
  id: string
  subject: string
  from: string // "Name <address>" or just the address
  // The start of the message, one line
  summary: string
  receivedAt?: string // ISO 8601
  account: string // The account's name from Settings
  unread: boolean
}

export interface EmailFeed {
  emails: Email[]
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
