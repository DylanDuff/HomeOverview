import { randomUUID } from 'node:crypto'
import type { EmailAccountInput, EmailAccountView } from '#shared/types/email'

// The household's IMAP accounts, shared by every screen. Stored via Nitro
// storage (the `config` mount) with the password sealed (secretBox.ts).
// Passwords never leave the server: the page only gets EmailAccountView.

export interface StoredEmailAccount extends Omit<EmailAccountInput, 'password'> {
  id: string
  password: SealedSecret
}

export const MAX_EMAIL_ACCOUNTS = 6
const STORAGE_KEY = 'email-accounts'
const MAX_LABEL = 40

export async function getEmailAccounts(): Promise<StoredEmailAccount[]> {
  return (await useStorage('config').getItem<StoredEmailAccount[]>(STORAGE_KEY)) ?? []
}

async function saveEmailAccounts(accounts: StoredEmailAccount[]): Promise<void> {
  await useStorage('config').setItem(STORAGE_KEY, accounts)
}

export function viewEmailAccount(account: StoredEmailAccount): EmailAccountView {
  const { password: _password, ...rest } = account
  return { ...rest, status: emailAccountStatus(account.id) }
}

function badRequest(message: string): never {
  throw createError({ statusCode: 400, message })
}

// Checks and normalises what the page sent. The password is optional here;
// callers decide whether one is required.
export function parseEmailAccountInput(body: unknown): EmailAccountInput {
  const input = (body ?? {}) as Partial<Record<keyof EmailAccountInput, unknown>>
  const label = String(input.label ?? '').trim().slice(0, MAX_LABEL)
  const host = String(input.host ?? '').trim().toLowerCase()
  const port = Number(input.port)
  const username = String(input.username ?? '').trim()
  const mailbox = String(input.mailbox ?? '').trim() || 'INBOX'
  const password = typeof input.password === 'string' && input.password !== '' ? input.password : undefined

  if (!label) badRequest('Give the account a name.')
  if (!/^[a-z0-9.-]+$/.test(host)) badRequest('Enter the IMAP server, e.g. imap.gmail.com.')
  if (!Number.isInteger(port) || port < 1 || port > 65535) badRequest('The port must be a number from 1 to 65535.')
  if (input.security !== 'tls' && input.security !== 'starttls') badRequest('Choose TLS or STARTTLS.')
  if (input.show !== 'unread' && input.show !== 'latest') badRequest('Choose unread or latest messages.')
  if (!username) badRequest('Enter the username (usually the email address).')

  return { label, host, port, security: input.security, username, mailbox, show: input.show, ...(password ? { password } : {}) }
}

function requireKey() {
  if (!canSeal()) throw createError({ statusCode: 409, message: 'Set NUXT_EMAIL_KEY on the server before adding email accounts.' })
}

// Logs in with the new details before anything is saved, so a typo can't
// leave the inbox silently empty. Then (re)starts that account's sync.
async function storeEmailAccount(account: StoredEmailAccount, password: string): Promise<EmailAccountView> {
  await verifyImapLogin(account, password)
  const accounts = await getEmailAccounts()
  const index = accounts.findIndex(existing => existing.id === account.id)
  if (index === -1) accounts.push(account)
  else accounts[index] = account
  await saveEmailAccounts(accounts)
  startEmailAccountSync(account)
  return viewEmailAccount(account)
}

export async function addEmailAccount(input: EmailAccountInput): Promise<EmailAccountView> {
  requireKey()
  if (!input.password) badRequest('Enter the password.')
  if ((await getEmailAccounts()).length >= MAX_EMAIL_ACCOUNTS) badRequest(`At most ${MAX_EMAIL_ACCOUNTS} accounts.`)
  const { password, ...details } = input
  return await storeEmailAccount({ ...details, id: randomUUID(), password: seal(password) }, password)
}

// No password = keep the saved one (it must still be readable to log in)
export async function updateEmailAccount(id: string, input: EmailAccountInput): Promise<EmailAccountView> {
  requireKey()
  const existing = (await getEmailAccounts()).find(account => account.id === id)
  if (!existing) throw createError({ statusCode: 404, message: 'No such account.' })
  let password = input.password
  if (!password) {
    try {
      password = unseal(existing.password)
    }
    catch {
      badRequest('The saved password can\'t be read (NUXT_EMAIL_KEY changed?). Enter it again.')
    }
  }
  const { password: _typed, ...details } = input
  return await storeEmailAccount({ ...details, id, password: seal(password) }, password)
}

export async function removeEmailAccount(id: string): Promise<void> {
  const accounts = await getEmailAccounts()
  await saveEmailAccounts(accounts.filter(account => account.id !== id))
  await stopEmailAccountSync(id)
}
