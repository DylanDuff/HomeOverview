import { ImapFlow } from 'imapflow'
import type { FetchMessageObject, MessageStructureObject } from 'imapflow'
import type { Email, EmailAccountStatus, EmailBody, EmailEdit } from '#shared/types/email'

// An inbox message plus its Message-ID, which emailFeed.ts uses to merge
// copies of one message delivered to several accounts
export interface ImapEmail extends Email {
  messageId?: string
}

// Live IMAP sync for the household's email accounts (emailAccounts.ts). One
// connection per account, with the mailbox opened read-only (EXAMINE), so
// syncing never marks anything as read. IMAP IDLE (imapflow's
// auto-idle) reports new, removed and re-flagged messages; each re-reads the
// account and, if the merged list changed, pushes it to every dashboard as
// an `emails` HomeUpdate (emailFeed.ts). A 5 minute poll covers anything
// IDLE misses. Edits (read, unread, archive) run on their own short
// connection; the reader downloads bodies over the sync one (BODY.PEEK).
// Dropped connections reconnect with 5s → 5min backoff. Docs: docs/email.md.

const PER_ACCOUNT = 20
const RETRY_MIN_MS = 5_000
const RETRY_MAX_MS = 5 * 60_000
const POLL_MS = 5 * 60_000
const REFRESH_DEBOUNCE_MS = 1_000
const FIRST_SYNC_WAIT_MS = 5_000
const PREVIEW_LENGTH = 200
const MAX_PREVIEWS = 500
// Reader bodies: plenty for a real message, bounded for a huge newsletter
const BODY_BYTES = 256 * 1024
const MAX_BODIES = 50

interface Session {
  account: StoredEmailAccount
  client: ImapFlow | null
  status: EmailAccountStatus
  emails: ImapEmail[]
  stopped: boolean
  retryMs: number
  retryTimer?: ReturnType<typeof setTimeout>
  refreshTimer?: ReturnType<typeof setTimeout>
  pollTimer?: ReturnType<typeof setInterval>
  syncing: Promise<void>
  firstSync: Promise<void>
  settleFirstSync: () => void
}

const sessions = new Map<string, Session>()
// Message previews never change, so each is downloaded once
// (key: account, UIDVALIDITY, UID)
const previews = new Map<string, string>()
const bodies = new Map<string, EmailBody>()
// Which part holds each listed message's text, from the sync's body
// structure, so opening one downloads it straight away
const textParts = new Map<string, TextPart>()

interface TextPart {
  part: string
  plain: boolean
}
let started: Promise<void> = Promise.resolve()

export function startEmailSync(): void {
  started = getEmailAccounts().then(accounts => accounts.forEach(startEmailAccountSync))
}

export function stopEmailSync(): void {
  for (const session of sessions.values()) closeSession(session)
  sessions.clear()
}

// Starts (or restarts, after an edit) one account's connection
export function startEmailAccountSync(account: StoredEmailAccount): void {
  const previous = sessions.get(account.id)
  if (previous) closeSession(previous)

  let settleFirstSync = () => {}
  const firstSync = new Promise<void>((resolve) => { settleFirstSync = resolve })
  const session: Session = {
    account,
    client: null,
    status: { state: 'connecting', syncedAt: previous?.status.syncedAt },
    emails: previous?.emails ?? [],
    stopped: false,
    retryMs: RETRY_MIN_MS,
    syncing: Promise.resolve(),
    firstSync,
    settleFirstSync,
  }
  session.pollTimer = setInterval(() => queueRefresh(session), POLL_MS)
  sessions.set(account.id, session)
  void connect(session)
}

export async function stopEmailAccountSync(id: string): Promise<void> {
  const session = sessions.get(id)
  if (!session) return
  closeSession(session)
  sessions.delete(id)
  await publishEmailFeed()
}

// Pull to refresh: re-read every connected mailbox now, and retry an account
// waiting out its reconnect backoff straight away. An account mid-connect is
// left to finish; its first read is on the way anyway.
export async function refreshEmailAccounts(): Promise<void> {
  await started
  await Promise.all([...sessions.values()].map((session) => {
    if (session.client?.usable) return refresh(session)
    if (!session.retryTimer) return
    clearTimeout(session.retryTimer)
    session.retryTimer = undefined
    return connect(session)
  }))
}

export function emailAccountStatus(id: string): EmailAccountStatus {
  return sessions.get(id)?.status ?? { state: 'connecting' }
}

// Every account's messages, or null when no accounts are set up
export async function getImapEmails({ wait = true } = {}): Promise<ImapEmail[] | null> {
  await started
  if (sessions.size === 0) return null
  if (wait) {
    const firstSyncs = Promise.all([...sessions.values()].map(session => session.firstSync))
    await Promise.race([firstSyncs, new Promise(resolve => setTimeout(resolve, FIRST_SYNC_WAIT_MS))])
  }
  return [...sessions.values()].flatMap(session => session.emails)
}

// Read / unread (opening a message, Mark unread, long press > Mark as read)
// or archive (findArchive). The sync connection stays read-only, so each
// edit logs in separately, opens the folder read-write and checks
// UIDVALIDITY so a stale id can't touch the wrong message. The account's IDLE then reports the change; a
// refresh is queued too in case it doesn't.
export async function editEmail(id: string, edit: EmailEdit): Promise<void> {
  const { session, validity, uid } = findMessage(id)
  const client = createImapClient(session.account, readPassword(session))
  client.on('error', () => {})
  try {
    await client.connect()
    const mailbox = await client.mailboxOpen(session.account.mailbox)
    if (String(mailbox.uidValidity) !== validity) throw createError({ statusCode: 409, message: 'The folder changed. Try again in a moment.' })
    if (edit === 'read') await client.messageFlagsAdd(uid, ['\\Seen'], { uid: true })
    else if (edit === 'unread') await client.messageFlagsRemove(uid, ['\\Seen'], { uid: true })
    else {
      const archive = await findArchive(client, session.account.mailbox)
      if (!archive) throw createError({ statusCode: 409, message: `${session.account.label} has no Archive folder.` })
      if (!await client.messageMove(uid, archive, { uid: true })) throw createError({ statusCode: 502, message: 'The server wouldn\'t move it to Archive.' })
    }
    await client.logout()
  }
  catch (error) {
    client.close()
    if ((error as { statusCode?: number }).statusCode) throw error
    throw createError({ statusCode: 502, message: describeImapError(error) })
  }
  queueRefresh(session)
}

// Where Archive puts a message: the folder the server marks \\Archive
// (iCloud, Fastmail, Yahoo), else Gmail's \\All ("All Mail": moving there
// just drops the Inbox label, which is Gmail's archive), else one named
// Archive. Never the folder the message is already in.
async function findArchive(client: ImapFlow, current: string): Promise<string | undefined> {
  const folders = (await client.list()).filter(folder => folder.path !== current)
  return (folders.find(folder => folder.specialUse === '\\Archive')
    ?? folders.find(folder => folder.specialUse === '\\All')
    ?? folders.find(folder => /^archives?$/i.test(folder.name)))?.path
}

// The reader's view of one message: its text part (plain preferred, else
// HTML) split into a short chat of it and the replies it quotes by
// emailBody.ts. Read over the account's sync connection
// (BODY.PEEK, so reading it here doesn't mark it read) and cached, since a
// message's body never changes.
export async function readEmailBody(id: string): Promise<EmailBody> {
  const cached = bodies.get(id)
  if (cached) return cached
  const { session, validity, uid } = findMessage(id)
  const client = session.client
  if (!client?.usable || String(client.mailbox && client.mailbox.uidValidity) !== validity) {
    throw createError({ statusCode: 503, message: 'This account is reconnecting. Try again in a moment.' })
  }
  let text = textParts.get(id)
  if (!text) {
    const message = await client.fetchOne(uid, { bodyStructure: true }, { uid: true })
    if (!message) throw createError({ statusCode: 404, message: 'That email isn\'t in the inbox any more.' })
    text = textPartOf(message)
  }
  const content = text ? await downloadPart(client, uid, text.part, BODY_BYTES) : ''
  // The household's own addresses, so its replies show as mine
  const own = [...sessions.values()].map(item => item.account.username.toLowerCase()).filter(name => name.includes('@'))
  const body = text?.plain === false ? htmlToBody(content, own) : plainToBody(content, own)
  bodies.set(id, body)
  if (bodies.size > MAX_BODIES) bodies.delete(bodies.keys().next().value!)
  return body
}

// An id is `<account>:<UIDVALIDITY>:<UID>` (see Email.id)
function findMessage(id: string): { session: Session, validity: string, uid: string } {
  const [accountId, validity, uid] = id.split(':')
  const session = accountId ? sessions.get(accountId) : undefined
  if (!session || !validity || !uid || !/^\d+$/.test(uid)) throw createError({ statusCode: 404, message: 'That email isn\'t in the inbox any more.' })
  return { session, validity, uid }
}

function readPassword(session: Session): string {
  try {
    return unseal(session.account.password)
  }
  catch {
    throw createError({ statusCode: 409, message: 'The saved password can\'t be read. Enter it again in Settings.' })
  }
}

function createImapClient(account: StoredEmailAccount, password: string): ImapFlow {
  return new ImapFlow({
    host: account.host,
    port: account.port,
    secure: account.security === 'tls',
    // Never fall back to plain text on a STARTTLS account
    ...(account.security === 'starttls' ? { doSTARTTLS: true } : {}),
    auth: { user: account.username, pass: password },
    logger: false,
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
  })
}

// Logs in and opens the mailbox once, to check details before they're saved
export async function verifyImapLogin(account: StoredEmailAccount, password: string): Promise<void> {
  const client = createImapClient(account, password)
  client.on('error', () => {})
  try {
    await client.connect()
    await client.mailboxOpen(account.mailbox, { readOnly: true })
    await client.logout()
  }
  catch (error) {
    client.close()
    throw createError({ statusCode: 400, message: describeImapError(error) })
  }
}

function describeImapError(error: unknown): string {
  const failure = error as { authenticationFailed?: boolean, code?: string, serverResponseCode?: string, responseText?: string, message?: string }
  if (failure.authenticationFailed) return 'Login failed. Check the username and password (Gmail, iCloud and Yahoo need an app password).'
  if (failure.serverResponseCode === 'NONEXISTENT' || /mailbox|folder/i.test(failure.responseText ?? '')) return 'That folder doesn\'t exist on the server.'
  if (failure.code === 'ENOTFOUND' || failure.code === 'EAI_AGAIN') return 'Can\'t find that server. Check the address.'
  if (failure.code === 'ECONNREFUSED') return 'The server refused the connection. Check the port.'
  if (/timeout/i.test(`${failure.code} ${failure.message}`)) return 'The server didn\'t answer. Check the address, port and security.'
  if (/certificate|ssl|tls/i.test(failure.message ?? '')) return 'Secure connection failed. Check the port and security setting.'
  return failure.responseText || failure.message || 'Couldn\'t connect.'
}

function closeSession(session: Session): void {
  session.stopped = true
  clearTimeout(session.retryTimer)
  clearTimeout(session.refreshTimer)
  clearInterval(session.pollTimer)
  session.settleFirstSync()
  const client = session.client
  session.client = null
  if (client?.usable) client.logout().catch(() => client.close())
  else client?.close()
}

function setError(session: Session, error: unknown | string): void {
  const message = typeof error === 'string' ? error : describeImapError(error)
  if (session.status.error !== message) console.warn(`[email] ${session.account.label}: ${message}`)
  session.status = { ...session.status, state: 'error', error: message }
  session.settleFirstSync()
}

async function connect(session: Session): Promise<void> {
  if (session.stopped) return
  const { account } = session
  let password: string
  try {
    password = unseal(account.password)
  }
  catch {
    // Retrying can't help: the key changed or went missing
    setError(session, 'The saved password can\'t be read (NUXT_EMAIL_KEY changed?). Enter it again in Settings.')
    return
  }

  session.status = { ...session.status, state: 'connecting', error: undefined }
  const client = createImapClient(account, password)
  session.client = client
  client.on('error', error => setError(session, error))
  client.on('close', () => {
    if (session.client !== client) return
    session.client = null
    scheduleReconnect(session)
  })
  for (const event of ['exists', 'expunge', 'flags']) client.on(event, () => queueRefresh(session))

  try {
    await client.connect()
    await client.mailboxOpen(account.mailbox, { readOnly: true })
    session.retryMs = RETRY_MIN_MS
    await refresh(session)
  }
  catch (error) {
    setError(session, error)
    // A rejected password won't fix itself quickly: retry at the slowest rate
    if ((error as { authenticationFailed?: boolean }).authenticationFailed) session.retryMs = RETRY_MAX_MS
    if (session.client === client) session.client = null
    client.close()
    scheduleReconnect(session)
  }
}

function scheduleReconnect(session: Session): void {
  if (session.stopped || session.retryTimer) return
  session.retryTimer = setTimeout(() => {
    session.retryTimer = undefined
    void connect(session)
  }, session.retryMs)
  session.retryMs = Math.min(session.retryMs * 2, RETRY_MAX_MS)
}

// IDLE events come in bursts (a new message is EXISTS then FETCH): settle first
function queueRefresh(session: Session): void {
  clearTimeout(session.refreshTimer)
  session.refreshTimer = setTimeout(() => void refresh(session), REFRESH_DEBOUNCE_MS)
}

// One read at a time per connection
function refresh(session: Session): Promise<void> {
  session.syncing = session.syncing.then(() => readMailbox(session)).catch(error => setError(session, error))
  return session.syncing
}

async function readMailbox(session: Session): Promise<void> {
  const client = session.client
  if (!client?.usable || session.stopped) return
  const { account } = session

  const found = await client.search(account.show === 'unread' ? { seen: false } : { all: true }, { uid: true })
  // Higher UID = arrived later
  const uids = (found || []).sort((a, b) => b - a).slice(0, PER_ACCOUNT)
  const messages = uids.length
    ? await client.fetchAll(uids.join(','), { envelope: true, flags: true, internalDate: true, bodyStructure: true, headers: ['authentication-results'] }, { uid: true })
    : []
  const validity = client.mailbox ? String(client.mailbox.uidValidity) : '0'

  // A flag change made elsewhere (opening a message marks it read on
  // another connection) can arrive as an unsolicited FETCH mid-read, and
  // imapflow hands it back as a result with only flags. Keep one full
  // result per UID; without one, keep what we had with the new flags.
  const full = new Map<number, FetchMessageObject>()
  const flags = new Map<number, Set<string>>()
  for (const message of messages) {
    if (message.envelope) full.set(message.uid, message)
    else if (message.flags) flags.set(message.uid, message.flags)
  }
  const emails: ImapEmail[] = []
  for (const uid of uids) {
    const message = full.get(uid)
    if (message) {
      emails.push(await toEmail(client, session, validity, message))
      continue
    }
    const previous = session.emails.find(email => email.id === `${session.account.id}:${validity}:${uid}`)
    const seen = flags.get(uid)
    if (previous) emails.push(seen ? { ...previous, unread: !seen.has('\\Seen') } : previous)
  }
  if (session.stopped) return

  session.emails = emails
  session.status = { state: 'connected', syncedAt: new Date().toISOString() }
  session.settleFirstSync()
  await publishEmailFeed()
}

async function toEmail(client: ImapFlow, session: Session, validity: string, message: FetchMessageObject): Promise<ImapEmail> {
  const id = `${session.account.id}:${validity}:${message.uid}`
  const text = textPartOf(message)
  if (text) textParts.set(id, text)
  if (textParts.size > MAX_PREVIEWS) textParts.delete(textParts.keys().next().value!)
  let summary = previews.get(id)
  if (summary === undefined) {
    summary = await readPreview(client, message).catch(() => '')
    previews.set(id, summary)
    if (previews.size > MAX_PREVIEWS) previews.delete(previews.keys().next().value!)
  }
  const sender = message.envelope?.from?.[0]
  const date = message.envelope?.date ?? message.internalDate
  const from = sender?.name ? `${sender.name} <${sender.address ?? ''}>` : (sender?.address ?? '')
  return {
    id,
    subject: message.envelope?.subject?.trim() || '(no subject)',
    from,
    logo: senderLogo(from, message.headers),
    summary,
    receivedAt: date ? new Date(date).toISOString() : undefined,
    account: session.account.label,
    unread: !message.flags?.has('\\Seen'),
    messageId: message.envelope?.messageId || undefined,
  }
}

// The first part of a given type that isn't an attachment. A single-part
// message has no part number; its body is part 1.
function findPart(node: MessageStructureObject | undefined, type: string): string | undefined {
  if (!node) return undefined
  if (node.childNodes?.length) {
    for (const child of node.childNodes) {
      const part = findPart(child, type)
      if (part) return part
    }
    return undefined
  }
  return node.type === type && node.disposition !== 'attachment' ? (node.part ?? '1') : undefined
}

// The part to read a message's text from: text/plain, else text/html
function textPartOf(message: FetchMessageObject): TextPart | undefined {
  const plain = findPart(message.bodyStructure, 'text/plain')
  const part = plain ?? findPart(message.bodyStructure, 'text/html')
  return part ? { part, plain: !!plain } : undefined
}

async function readPreview(client: ImapFlow, message: FetchMessageObject): Promise<string> {
  const text = textPartOf(message)
  if (!text) return ''
  // HTML often spends its first few KB on <head>, so read more of it
  const content = await downloadPart(client, String(message.uid), text.part, text.plain ? 4096 : 16384)
  return previewText(text.plain ? content : htmlToText(content))
}

// One body part, decoded (transfer encoding and charset) by imapflow
async function downloadPart(client: ImapFlow, uid: string, part: string, maxBytes: number): Promise<string> {
  const download = await client.download(uid, part, { uid: true, maxBytes })
  if (!download.content) return ''
  const chunks: Buffer[] = []
  for await (const chunk of download.content) chunks.push(Buffer.from(chunk))
  return Buffer.concat(chunks).toString('utf8')
}

function htmlToText(html: string): string {
  return html
    .replace(/<(head|style|script)\b[\s\S]*?(<\/\1>|$)/gi, ' ')
    // Block tags separate words; inline ones (<b>, <a>) sit inside them
    .replace(/<\/?(p|div|br|li|tr|td|th|h\d|table|blockquote)\b[^>]*>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&#x27;|&apos;/gi, '\'')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/&#?\w+;/g, ' ')
}

// Collapsed to one line, quoted replies dropped, cut at a word
function previewText(text: string): string {
  const flat = text
    .split('\n')
    .filter(line => !line.trimStart().startsWith('>'))
    .join(' ')
    .replace(/[​-‍͏﻿­]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (flat.length <= PREVIEW_LENGTH) return flat
  const cut = flat.slice(0, PREVIEW_LENGTH)
  return `${cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : PREVIEW_LENGTH)}…`
}
