import { parseHTML } from 'linkedom'
import type { EmailBody, EmailSpan, EmailThreadMessage } from '#shared/types/email'

// Turns one email's text into the reader's chat: the newest message plus
// the replies quoted under it, each as paragraphs of text and links. A
// quoted reply starts at a header ("On … X wrote:", Outlook's From/Sent
// block, a forwarded header); the lines after it, one `>` level removed,
// are parsed the same way, so each level becomes one message. Signatures
// are cut, and only the newest MAX_MESSAGES are kept. HTML is walked into
// the same line model (never passed to the page), with blockquotes turned
// back into `>` lines, so both paths share the parsing. Docs: docs/email.md.

const MAX_CHARS = 12_000
const MAX_MESSAGES = 8
const MAX_LINK_TEXT = 40

type Line = EmailSpan[]

// Signature containers mail clients add to HTML
const SIGNATURE_SELECTORS = [
  '.gmail_signature',
  '[data-smartmail="gmail_signature"]',
  '#ymail_android_signature',
  '.moz-signature',
  '.protonmail_signature_block',
  '#Signature',
]

// "On … wrote:" (and a few other languages): the line before a quote
const WROTE = /^On\b.{0,300}\bwrote:?$/i

// Lines that start a quoted or forwarded message
const REPLY_HEADERS = [
  WROTE,
  /^(Le|Am|El|Il|Op)\b.{0,300}\b(a écrit|schrieb|escribió|ha scritto|schreef)\s*:?$/i,
  /^-{2,}\s*(Original Message|Forwarded message)\s*-{2,}$/i,
  /^Begin forwarded message:?$/i,
  /^_{20,}$/,
]

// Fields in an Outlook / forwarded header block
const HEADER_FIELD = /^\*?(From|Sent|Date|To|Cc|Subject|Reply-To)\s*:\*?\s*(.*)$/i

// A line drawn with characters: ------, ======, ******, ──────
const RULE = /^\s*([-=_*~─━·•]\s?){5,}\s*$/

// "Qty: 1", "Order number: 123": a short field name leading a line (not
// a time like "Meet at 7:30", nor a URL)
const LABEL = /^([A-Z][\w &#.'()-]{0,28}[A-Za-z)]:)(?!\/\/)(\s*\S)/

// Lines that start a signature
const SIGNATURES = [
  /^--\s?$/,
  /^Sent from (my|Mail for|Outlook|Yahoo)\b/i,
  /^Get Outlook for\b/i,
]

const BLOCKS = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'TABLE', 'UL', 'OL', 'BLOCKQUOTE', 'PRE', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER'])
const LINES = new Set(['DIV', 'TR', 'LI', 'CENTER', 'DT', 'DD'])
const SKIP = new Set(['HEAD', 'STYLE', 'SCRIPT', 'TITLE', 'IMG', 'svg', 'SVG', 'NOSCRIPT', 'TEMPLATE', 'BUTTON', 'INPUT', 'SELECT'])

interface Author {
  name?: string
  address?: string
  date?: string
}

// `own`: the household's addresses (account usernames), lower case, so
// replies they sent are marked `mine`
export function plainToBody(text: string, own: string[] = []): EmailBody {
  const lines: Line[] = text.split(/\r?\n/).map(line => (line.trim() ? [{ text: line }] : []))
  return toThread(unwrap(lines), own)
}

export function htmlToBody(html: string, own: string[] = []): EmailBody {
  const { document } = parseHTML(html.includes('<html') ? html : `<html><body>${html}</body></html>`)
  let trimmed = false
  for (const element of document.querySelectorAll(SIGNATURE_SELECTORS.join(','))) {
    element.remove()
    trimmed = true
  }
  const lines: Line[] = [[]]
  walk(document.body ?? document.documentElement, lines, 0)
  const body = toThread(lines, own)
  return { ...body, trimmed: body.trimmed || trimmed }
}

// HTML → lines: block elements leave a blank line (a paragraph break),
// div/tr/li/br start a new line, links keep their href, and text inside
// blockquotes gets a `>` per level, like plain-text quoting
function walk(node: Node, lines: Line[], depth: number, href?: string): void {
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === 3) {
      const text = (child.textContent ?? '').replace(/\s+/g, ' ')
      const line = lines.at(-1)!
      if (!text.trim() && !line.length) continue
      if (!line.length && depth) line.push({ text: `${'>'.repeat(depth)} ` })
      line.push(href ? { text, href } : { text })
      continue
    }
    if (child.nodeType !== 1) continue
    const element = child as Element
    if (SKIP.has(element.tagName) || isHidden(element)) continue
    if (element.tagName === 'BR') {
      lines.push([])
      continue
    }
    if (element.tagName === 'HR') {
      breakLine(lines, false)
      lines.at(-1)!.push({ text: `${depth ? `${'>'.repeat(depth)} ` : ''}-----` })
      lines.push([])
      continue
    }
    const block = BLOCKS.has(element.tagName)
    const line = block || LINES.has(element.tagName)
    if (line) breakLine(lines, block)
    if (element.tagName === 'LI') lines.at(-1)!.push({ text: `${depth ? `${'>'.repeat(depth)} ` : ''}• ` })
    // Table cells on one row stay apart
    if ((element.tagName === 'TD' || element.tagName === 'TH') && lines.at(-1)!.length) lines.at(-1)!.push({ text: '  ' })
    const link = element.tagName === 'A' ? safeHref(element.getAttribute('href')) : undefined
    walk(element, lines, depth + (element.tagName === 'BLOCKQUOTE' ? 1 : 0), link ?? href)
    if (line) breakLine(lines, block)
  }
}

function breakLine(lines: Line[], paragraph: boolean): void {
  if (lines.at(-1)!.length) lines.push([])
  if (paragraph && lines.at(-2)?.length) lines.push([])
}

// Preheaders and tracking blocks hidden with inline styles
function isHidden(element: Element): boolean {
  if (element.hasAttribute('hidden')) return true
  const style = (element.getAttribute('style') ?? '').replace(/\s/g, '').toLowerCase()
  return /display:none|visibility:hidden|max-height:0(px)?(;|$)|font-size:0(px)?(;|$)|opacity:0(;|$)/.test(style)
}

function safeHref(href: string | null): string | undefined {
  if (!href) return undefined
  try {
    const url = new URL(href.trim())
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : undefined
  }
  catch {
    return undefined
  }
}

// Plain text is often hard-wrapped near 72 columns: rejoin those lines so a
// paragraph flows in its bubble, but keep short lines (lists, addresses),
// lines that end a sentence and reply headers. Quoted lines rejoin within
// their own level.
function unwrap(lines: Line[]): Line[] {
  const result: Line[] = []
  let previous = ''
  for (const line of lines) {
    const text = textOf(line)
    const level = quoteLevel(text)
    const body = text.replace(/^[>\s]*/, '')
    const previousBody = previous.replace(/^[>\s]*/, '')
    const wrapped = previous.length >= 60 && previous.length <= 80 && !/[.!?:]$/.test(previous.trim())
    if (wrapped && body.trim() && quoteLevel(previous) === level && !isHeaderText(previousBody) && !isHeaderText(body)) {
      result.at(-1)!.push({ text: ` ${body}` })
    }
    else {
      result.push([...line])
    }
    previous = text
  }
  return result
}

// Newest first while parsing; returned oldest first, as a chat reads
function toThread(lines: Line[], own: string[]): EmailBody {
  const newestFirst: EmailThreadMessage[] = []
  let trimmed = false
  let current: Line[] | undefined = lines
  let author: Author = {}
  while (current) {
    if (newestFirst.length === MAX_MESSAGES) {
      trimmed = true
      break
    }
    const reply = splitReply(current)
    trimmed ||= reply.cut
    const paragraphs = toParagraphs(reply.body)
    if (paragraphs.length) newestFirst.push({ ...author, mine: false, paragraphs })
    author = reply.author ?? {}
    current = reply.rest
  }
  markMine(newestFirst, own)

  // Cap the length: drop the oldest messages, then cut the newest
  const messages: EmailThreadMessage[] = []
  let total = 0
  for (const message of newestFirst) {
    const length = lengthOf(message.paragraphs.flat())
    if (messages.length && total + length > MAX_CHARS) {
      trimmed = true
      break
    }
    total += length
    messages.unshift(message)
  }
  let truncated = false
  const newest = messages.at(-1)
  if (newest && total > MAX_CHARS) {
    let kept = 0
    const paragraphs = newest.paragraphs.filter((paragraph) => {
      kept += lengthOf(paragraph)
      return kept <= MAX_CHARS
    })
    truncated = paragraphs.length < newest.paragraphs.length
    newest.paragraphs = paragraphs.length ? paragraphs : newest.paragraphs.slice(0, 1)
  }
  return { messages, trimmed, truncated }
}

// One level: what was written above the first reply header (signature and
// stray `>` lines cut), who wrote the quoted part, and the quoted lines
// with one `>` level removed
function splitReply(lines: Line[]): { body: Line[], cut: boolean, author?: Author, rest?: Line[] } {
  const header = lines.findIndex((_, index) => startsQuote(lines, index))
  let body = header < 0 ? lines : lines.slice(0, header)
  let cut = false

  const signature = body.findIndex((line, index) => index > 0 && hasText(body.slice(0, index)) && SIGNATURES.some(pattern => pattern.test(textOf(line).trim())))
  if (signature > 0) {
    body = body.slice(0, signature)
    cut = true
  }
  const unquoted = body.filter(line => !quoteLevel(textOf(line)))
  if (unquoted.length !== body.length) cut = true
  if (header < 0) return { body: unquoted, cut }

  const { author, end } = readHeader(lines, header)
  const rest = lines.slice(end)
  const quoted = rest.filter(line => textOf(line).trim())
  // "On … wrote:" quotes with `>`; Outlook pastes the original below as is
  const unquote = quoted.length > 0 && quoted.every(line => quoteLevel(textOf(line)))
  return { body: unquoted, cut, author, rest: unquote ? rest.map(stripQuote) : rest }
}

// The header at `index`: who wrote the quoted message, when, and the line
// the quoted message starts on
function readHeader(lines: Line[], index: number): { author: Author, end: number } {
  const text = textOf(lines[index]!).trim()
  const next = textOf(lines[index + 1] ?? []).trim()
  const oneLine = WROTE.test(text)
  if (oneLine || (/^On\b/i.test(text) && WROTE.test(`${text} ${next}`))) {
    // "On Fri, 5 Dec 2026 at 7:12 pm, Dylan Duff <dylan@example.com> wrote:"
    const match = (oneLine ? text : `${text} ${next}`).match(/^On\s+(.*),\s*([^,]*?)\s*(?:<([^>]+)>)?\s*wrote:?$/i)
    return { author: { date: match?.[1]?.trim(), ...person(match?.[2], match?.[3]) }, end: index + (oneLine ? 1 : 2) }
  }
  // Marker line(s) then From:/Sent:/To:/Subject: fields (Outlook, forwards)
  const author: Author = {}
  let end = HEADER_FIELD.test(text) ? index : index + 1
  for (; end < lines.length; end++) {
    const line = textOf(lines[end]!).trim()
    const field = line.match(HEADER_FIELD)
    if (!field) {
      if (!line && !author.name && !author.address) continue
      break
    }
    const [, key, value = ''] = field
    if (/^from$/i.test(key!)) {
      const address = value.match(/<([^>]+)>|mailto:([^\]\s]+)/)?.slice(1).find(Boolean)
      Object.assign(author, person(value.replace(/<[^>]*>|\[mailto:[^\]]*\]/g, ''), address))
    }
    else if (/^(sent|date)$/i.test(key!)) {
      author.date = value
    }
  }
  return { author, end }
}

function person(name?: string, address?: string): Author {
  const cleanName = name?.replace(/^["'\s]+|["'\s]+$/g, '')
  const cleanAddress = (address ?? (cleanName?.includes('@') ? cleanName : undefined))?.trim().toLowerCase()
  return {
    name: cleanName && !cleanName.includes('@') ? cleanName : undefined,
    address: cleanAddress || undefined,
  }
}

// Replies from the household's addresses are mine; a name-only header
// (some Outlook quotes) is mine if that name was seen with one of them
function markMine(messages: EmailThreadMessage[], own: string[]): void {
  const names = new Set<string>()
  for (const message of messages) {
    if (message.address && own.includes(message.address)) {
      message.mine = true
      if (message.name) names.add(message.name.toLowerCase())
    }
  }
  for (const message of messages) {
    if (!message.address && message.name && names.has(message.name.toLowerCase())) message.mine = true
  }
}

function startsQuote(lines: Line[], index: number): boolean {
  const text = textOf(lines[index]!).trim()
  if (!text) return false
  const next = textOf(lines[index + 1] ?? []).trim()
  // "On Mon, 1 Dec 2026 at 10:00, Someone <a@b.c>" + "wrote:" can wrap
  if (isHeaderText(text) || (/^On\b/i.test(text) && WROTE.test(`${text} ${next}`))) return true
  // Outlook: From: … then Sent:/Date:/To:/Subject: within a few lines
  return /^\*?From:\*?\s/i.test(text)
    && lines.slice(index + 1, index + 5).some(line => /^\*?(Sent|Date|To|Subject):\*?\s/i.test(textOf(line).trim()))
}

function isHeaderText(text: string): boolean {
  return REPLY_HEADERS.some(pattern => pattern.test(text.trim()))
}

function quoteLevel(text: string): number {
  return text.match(/^\s*((?:>\s?)+)/)?.[1]?.replace(/\s/g, '').length ?? 0
}

// Removes one `>` level from a line
function stripQuote(line: Line): Line {
  if (!line.length) return line
  const [first, ...rest] = line
  return [{ ...first!, text: first!.text.replace(/^\s*>\s?/, '') }, ...rest]
}

// Paragraphs at blank lines; lines inside one joined by line breaks. A
// drawn line becomes a rule paragraph (never first, last or doubled), and
// a leading field name is marked as a label.
function toParagraphs(lines: Line[]): EmailSpan[][] {
  const paragraphs: EmailSpan[][] = []
  let current: EmailSpan[] = []
  const flush = () => {
    if (current.length) paragraphs.push(current)
    current = []
  }
  for (const line of lines) {
    const spans = tidy(line.map(span => ({ ...span, text: span.text.replace(/[\u200B-\u200D\u034F\uFEFF\u00AD]/g, '') })))
    if (!spans.length) {
      flush()
      continue
    }
    if (RULE.test(textOf(spans))) {
      flush()
      if (paragraphs.length && !paragraphs.at(-1)![0]?.rule) paragraphs.push([{ text: '', rule: true }])
      continue
    }
    if (current.length) current.push({ text: '\n' })
    current.push(...labelled(spans))
  }
  flush()
  while (paragraphs.at(-1)?.[0]?.rule) paragraphs.pop()
  return paragraphs.map(paragraph => mergeSpans(paragraph.flatMap(linkify)))
}

// Splits a leading "Field:" off a line's first plain span
function labelled(spans: EmailSpan[]): EmailSpan[] {
  const [first, ...rest] = spans
  const match = !first!.href && first!.text.match(LABEL)
  if (!match) return spans
  return [{ text: match[1]!, label: true }, { text: first!.text.slice(match[1]!.length).trimStart() }, ...rest]
}

function textOf(line: Line): string {
  return line.map(span => span.text).join('')
}

function lengthOf(spans: EmailSpan[]): number {
  return spans.reduce((sum, span) => sum + span.text.length, 0)
}

function hasText(lines: Line[]): boolean {
  return lines.some(line => textOf(line).trim())
}

// Collapses runs of spaces and trims the line's ends
function tidy(line: Line): EmailSpan[] {
  const spans = mergeSpans(line.map(span => ({ ...span, text: span.text.replace(/[ \t ]+/g, ' ') })))
  if (!spans.length) return []
  spans[0]!.text = spans[0]!.text.trimStart()
  spans.at(-1)!.text = spans.at(-1)!.text.trimEnd()
  return spans.filter(span => span.text)
}

// Adjacent plain spans, or spans with the same link, become one
function mergeSpans(spans: EmailSpan[]): EmailSpan[] {
  const merged: EmailSpan[] = []
  for (const span of spans) {
    const last = merged.at(-1)
    if (last && last.href === span.href && !last.label && !span.label && !last.rule && !span.rule) last.text += span.text
    else merged.push({ ...span })
  }
  return merged
}

// Bare URLs in text become links (plain text mail, "View online: https://…").
// Links whose text is the URL itself show a short host/path instead.
const URL_PATTERN = /<?(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]'])>?/g

function linkify(span: EmailSpan): EmailSpan[] {
  if (span.label || span.rule) return [span]
  if (span.href) return [{ ...span, text: /^https?:\/\//.test(span.text.trim()) ? shortUrl(span.href) : span.text }]
  const result: EmailSpan[] = []
  let last = 0
  for (const match of span.text.matchAll(URL_PATTERN)) {
    const href = safeHref(match[1]!)
    if (!href) continue
    result.push({ text: span.text.slice(last, match.index) }, { text: shortUrl(href), href })
    last = match.index! + match[0].length
  }
  result.push({ text: span.text.slice(last) })
  return result.filter(item => item.text)
}

function shortUrl(href: string): string {
  const url = new URL(href)
  const text = `${url.hostname.replace(/^www\./, '')}${url.pathname === '/' ? '' : url.pathname}`
  return text.length > MAX_LINK_TEXT ? `${text.slice(0, MAX_LINK_TEXT - 1)}…` : text
}
