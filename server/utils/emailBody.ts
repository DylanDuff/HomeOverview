import { parseHTML } from 'linkedom'
import type { EmailBody, EmailSpan } from '#shared/types/email'

// Turns one email's text into what the reader shows: just what the sender
// wrote, as paragraphs of text and links. Quoted replies ("On … wrote:",
// Outlook's From/Sent block, `>` lines) and signatures are cut, so a reply
// in a long thread reads as one chat bubble group rather than the thread.
// HTML is walked into the same line model (never passed to the page), so
// both paths share the cutting and cleanup. Docs: docs/email.md.

const MAX_CHARS = 12_000
const MAX_LINK_TEXT = 40

type Line = EmailSpan[]

// Elements mail clients wrap quotes and signatures in
const QUOTE_SELECTORS = [
  'blockquote[type="cite"]',
  '.gmail_quote',
  '.gmail_quote_container',
  '.gmail_signature',
  '[data-smartmail="gmail_signature"]',
  '#appendonsend',
  '#divRplyFwdMsg',
  '.yahoo_quoted',
  '#ymail_android_signature',
  '.moz-cite-prefix',
  '.moz-signature',
  '.protonmail_quote',
  '.protonmail_signature_block',
  '#mail-editor-reference-message-container',
  '#Signature',
]

// Lines that start the quoted part of a reply
const REPLY_HEADERS = [
  /^On\b.{0,300}\bwrote:?$/i,
  /^(Le|Am|El|Il|Op)\b.{0,300}\b(a écrit|schrieb|escribió|ha scritto|schreef)\s*:?$/i,
  /^-{2,}\s*Original Message\s*-{2,}$/i,
  /^-{2,}\s*Forwarded message\s*-{2,}$/i,
  /^Begin forwarded message:?$/i,
  /^_{20,}$/,
]

// Lines that start a signature
const SIGNATURES = [
  /^--\s?$/,
  /^Sent from (my|Mail for|Outlook|Yahoo)\b/i,
  /^Get Outlook for\b/i,
]

const BLOCKS = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'TABLE', 'UL', 'OL', 'BLOCKQUOTE', 'PRE', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER'])
const LINES = new Set(['DIV', 'TR', 'LI', 'CENTER', 'DT', 'DD'])
const SKIP = new Set(['HEAD', 'STYLE', 'SCRIPT', 'TITLE', 'IMG', 'svg', 'SVG', 'NOSCRIPT', 'TEMPLATE', 'BUTTON', 'INPUT', 'SELECT'])

export function plainToBody(text: string): EmailBody {
  const lines: Line[] = text.split(/\r?\n/).map(line => (line.trim() ? [{ text: line }] : []))
  return finish(unwrap(lines))
}

export function htmlToBody(html: string): EmailBody {
  const { document } = parseHTML(html.includes('<html') ? html : `<html><body>${html}</body></html>`)
  let trimmed = false
  for (const element of document.querySelectorAll(QUOTE_SELECTORS.join(','))) {
    element.remove()
    trimmed = true
  }
  const lines: Line[] = [[]]
  walk(document.body ?? document.documentElement, lines)
  const body = finish(lines)
  return { ...body, trimmed: body.trimmed || trimmed }
}

// HTML → lines: block elements leave a blank line (a paragraph break),
// div/tr/li/br start a new line, links keep their href
function walk(node: Node, lines: Line[], href?: string): void {
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === 3) {
      const text = (child.textContent ?? '').replace(/\s+/g, ' ')
      if (text.trim() || lines.at(-1)!.length) lines.at(-1)!.push(href ? { text, href } : { text })
      continue
    }
    if (child.nodeType !== 1) continue
    const element = child as Element
    if (SKIP.has(element.tagName) || isHidden(element)) continue
    if (element.tagName === 'BR') {
      lines.push([])
      continue
    }
    const block = BLOCKS.has(element.tagName)
    const line = block || LINES.has(element.tagName)
    if (line) breakLine(lines, block)
    if (element.tagName === 'LI') lines.at(-1)!.push({ text: '• ' })
    // Table cells on one row stay apart
    if ((element.tagName === 'TD' || element.tagName === 'TH') && lines.at(-1)!.length) lines.at(-1)!.push({ text: '  ' })
    const link = element.tagName === 'A' ? safeHref(element.getAttribute('href')) : undefined
    walk(element, lines, link ?? href)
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
// paragraph flows in its bubble, but keep short lines (lists, addresses)
// and lines that end a sentence
function unwrap(lines: Line[]): Line[] {
  const result: Line[] = []
  let previous = ''
  for (const line of lines) {
    const text = textOf(line)
    const wrapped = previous.length >= 60 && previous.length <= 80 && !/[.!?:]$/.test(previous.trim())
    if (wrapped && text.trim() && !isQuote(line) && !previous.trimStart().startsWith('>')) result.at(-1)!.push({ text: ' ' }, ...line)
    else result.push([...line])
    previous = text
  }
  return result
}

function finish(raw: Line[]): EmailBody {
  const lines = raw.map(line => line.map(span => ({ ...span, text: span.text.replace(/[​-‍͏﻿­]/g, '') })))
  let trimmed = false

  // Cut at the first reply header or signature that has something above it
  const cut = lines.findIndex((line, index) => index > 0 && hasText(lines.slice(0, index)) && startsQuote(lines, index))
  if (cut > 0) {
    lines.length = cut
    trimmed = true
  }
  const kept = lines.filter(line => !isQuote(line))
  if (kept.length !== lines.length) trimmed = true

  // Paragraphs at blank lines; lines inside one joined by line breaks
  const paragraphs: EmailSpan[][] = []
  let current: EmailSpan[] = []
  for (const line of kept) {
    const spans = tidy(line)
    if (!spans.length) {
      if (current.length) paragraphs.push(current)
      current = []
      continue
    }
    if (current.length) current.push({ text: '\n' })
    current.push(...spans)
  }
  if (current.length) paragraphs.push(current)

  // Cap the length, cutting between paragraphs
  let total = 0
  const shown = paragraphs.filter((paragraph) => {
    total += paragraph.reduce((sum, span) => sum + span.text.length, 0)
    return total <= MAX_CHARS
  })
  const truncated = shown.length < paragraphs.length
  if (!shown.length && paragraphs.length) shown.push(paragraphs[0]!)

  return { paragraphs: shown.map(paragraph => mergeSpans(paragraph.flatMap(linkify))), trimmed, truncated }
}

function startsQuote(lines: Line[], index: number): boolean {
  const text = textOf(lines[index]!).trim()
  if (!text) return false
  if (SIGNATURES.some(pattern => pattern.test(text))) return true
  // "On Mon, 1 Dec 2026 at 10:00, Someone <a@b.c>" + "wrote:" can wrap
  const next = textOf(lines[index + 1] ?? []).trim()
  if (REPLY_HEADERS.some(pattern => pattern.test(text) || (/^On\b/i.test(text) && pattern.test(`${text} ${next}`)))) return true
  // Outlook: From: … then Sent:/Date:/To:/Subject: within a few lines
  return /^\*?From:\*?\s/i.test(text)
    && lines.slice(index + 1, index + 5).some(line => /^\*?(Sent|Date|To|Subject):\*?\s/i.test(textOf(line).trim()))
}

function isQuote(line: Line): boolean {
  return textOf(line).trimStart().startsWith('>')
}

function textOf(line: Line): string {
  return line.map(span => span.text).join('')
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

// Adjacent spans with the same link (or none) become one
function mergeSpans(spans: EmailSpan[]): EmailSpan[] {
  const merged: EmailSpan[] = []
  for (const span of spans) {
    const last = merged.at(-1)
    if (last && last.href === span.href) last.text += span.text
    else merged.push({ ...span })
  }
  return merged
}

// Bare URLs in text become links (plain text mail, "View online: https://…").
// Links whose text is the URL itself show a short host/path instead.
const URL_PATTERN = /<?(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]'])>?/g

function linkify(span: EmailSpan): EmailSpan[] {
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
