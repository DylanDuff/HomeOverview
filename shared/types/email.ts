// The inbox shown on the dashboard's Email page and counted in its header.
// It comes from the household's IMAP accounts (Settings > Email) when any
// are set up; otherwise an agent publishes a list via MCP set_emails.
export interface Email {
  subject: string
  from: string
  // IMAP: the start of the message. Agent: one short sentence on why it matters.
  summary: string
  receivedAt?: string // ISO 8601
  // IMAP only: a stable key, the account's name, and whether it's unread
  id?: string
  account?: string
  unread?: boolean
}

// generatedAt is when the list was built or published (absent for dummy data)
export interface EmailFeed {
  emails: Email[]
  generatedAt?: string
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
