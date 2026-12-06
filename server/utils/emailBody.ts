import { parseHTML } from 'linkedom'
import type { EmailBlock, EmailBody, EmailSpan, EmailThreadMessage } from '#shared/types/email'

// Turns one email's text into the reader's chat: the newest message plus
// the replies quoted under it, each as paragraphs of text and links. A
// quoted reply starts at a header ("On … X wrote:", Outlook's From/Sent
// block, a forwarded header); the lines after it, one `>` level removed,
// are parsed the same way, so each level becomes one message. Signatures
// are cut, and only the newest MAX_MESSAGES are kept. HTML is walked into
// the same line model (never passed to the page), with blockquotes turned
// back into `>` lines, so both paths share the parsing. Each message ends
// as blocks: paragraphs, headings, lists, data tables and rules.
// Docs: docs/email.md.

const MAX_CHARS = 12_000
const MAX_MESSAGES = 8
const MAX_LINK_TEXT = 40

// A span while parsing: HTML styling the line model carries along.
// `heading` lines become headings; `cell` (column index) and `header`
// mark the lines of a data table's rows (see walkTable).
interface Piece extends EmailSpan {
  heading?: true
  cell?: number
  header?: true
}

type Line = Piece[]

// What walk() passes down to the text inside an element
type Style = Omit<Piece, 'text' | 'label'>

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

// A list item: "- ", "• ", "* ", "1. ", "2) " (walk() writes <li> this way)
const ITEM = /^([•●▪◦*–-]|\d{1,2}[.)])\s+(?=\S)/

// An amount or count, for right-aligned table columns: $12.50, 1,200, 15%
const NUMERIC = /^[-+(]?[A-Z]{0,3}\s?[$€£¥]?\s?\d[\d,. ]*%?\)?(\s?[A-Z]{3})?$/

// "Qty: 1", "Order number: 123": a short field name leading a line (not
// a time like "Meet at 7:30", nor a URL)
const LABEL = /^([A-Z][\w &#.'()-]{0,28}[A-Za-z)]:)(?!\/\/)(\s*\S)/

// Lines that start a signature
const SIGNATURES = [
  /^--\s?$/,
  /^Sent from (my|Mail for|Outlook|Yahoo)\b/i,
  /^Get Outlook for\b/i,
]

const HEADINGS = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6'])
const BLOCKS = new Set(['P', ...HEADINGS, 'TABLE', 'UL', 'OL', 'BLOCKQUOTE', 'PRE', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER'])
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
// blockquotes gets a `>` per level, like plain-text quoting. Bold, italic
// and headings ride along on the spans; list items get a "• " or "1. "
// marker; data tables go through walkTable.
function walk(node: Node, lines: Line[], depth: number, style: Style = {}): void {
  const quote = depth ? `${'>'.repeat(depth)} ` : ''
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === 3) {
      const text = (child.textContent ?? '').replace(/\s+/g, ' ')
      const line = lines.at(-1)!
      if (!text.trim() && !line.length) continue
      if (!line.length && quote) line.push({ text: quote })
      line.push({ ...style, text })
      continue
    }
    if (child.nodeType !== 1) continue
    const element = child as Element
    const tag = element.tagName
    if (SKIP.has(tag) || isHidden(element)) continue
    if (tag === 'BR') {
      lines.push([])
      continue
    }
    if (tag === 'HR') {
      breakLine(lines, false)
      lines.at(-1)!.push({ text: `${quote}-----` })
      lines.push([])
      continue
    }
    if (tag === 'TABLE') {
      const table = dataTable(element)
      if (table) {
        walkTable(table, lines, quote, style)
        continue
      }
    }
    const block = BLOCKS.has(tag)
    const line = block || LINES.has(tag)
    if (line) breakLine(lines, block)
    if (tag === 'LI') lines.at(-1)!.push({ text: `${quote}${listMarker(element)} ` })
    // Table cells on one row stay apart
    if ((tag === 'TD' || tag === 'TH') && lines.at(-1)!.length) lines.at(-1)!.push({ text: '  ' })
    walk(element, lines, depth + (tag === 'BLOCKQUOTE' ? 1 : 0), { ...style, ...styleOf(element) })
    if (line) breakLine(lines, block)
  }
}

function styleOf(element: Element): Style {
  const tag = element.tagName
  if (tag === 'A') {
    const href = safeHref(element.getAttribute('href'))
    return href ? { href } : {}
  }
  if (tag === 'B' || tag === 'STRONG') return { strong: true }
  if (tag === 'I' || tag === 'EM') return { em: true }
  if (HEADINGS.has(tag)) return { heading: true }
  return {}
}

// "• " in a <ul>, the item's number in an <ol>
function listMarker(item: Element): string {
  const list = item.parentElement
  if (list?.tagName !== 'OL') return '•'
  const start = Number.parseInt(list.getAttribute('start') ?? '', 10)
  const index = Array.from(list.children).filter(sibling => sibling.tagName === 'LI').indexOf(item)
  return `${(Number.isFinite(start) ? start : 1) + index}.`
}

// A table of data (an order's items, a receipt's totals) rather than one
// that lays out the email: no nested tables, two or more rows, two to
// six columns that hold text, and short cells. Returns its rows' cells by
// column (colspan counted), only the columns that hold text: image and
// spacer columns are dropped.
function dataTable(table: Element): (Element | undefined)[][] | undefined {
  if (table.getAttribute('role') === 'presentation' || table.querySelector('table')) return undefined
  const rows = Array.from(table.querySelectorAll('tr'))
    .filter(row => !isHidden(row))
    .map(row => byColumn(Array.from(row.children).filter(cell => (cell.tagName === 'TD' || cell.tagName === 'TH') && !isHidden(cell))))
  const texts = rows.map(row => Array.from(row, cell => (cell?.textContent ?? '').replace(/\s+/g, ' ').trim()))
  const used = texts.filter(row => row.some(Boolean))
  const columns = [...new Set(texts.flatMap(row => row.flatMap((text, index) => (text ? [index] : []))))].sort((a, b) => a - b)
  if (used.length < 2 || columns.length < 2 || columns.length > 6) return undefined
  if (texts.some(row => row.some(text => text.length > 160))) return undefined
  if (used.filter(row => row.filter(Boolean).length >= 2).length < used.length / 2) return undefined
  return rows.filter((_, index) => texts[index]!.some(Boolean)).map(row => columns.map(column => row[column]))
}

// A row's cells at the column each starts in (a colspan="2" cell takes
// two columns, so the cells after it line up with the rows below)
function byColumn(cells: Element[]): (Element | undefined)[] {
  const row: (Element | undefined)[] = []
  for (const cell of cells) {
    row[row.length] = cell
    const span = Math.min(Number.parseInt(cell.getAttribute('colspan') ?? '', 10) || 1, 12)
    row.length += span - 1
  }
  return row
}

// One line per row; each cell's text keeps its column in `cell` (lines
// inside a cell joined by line breaks) and a row of <th> is a `header`
function walkTable(rows: (Element | undefined)[][], lines: Line[], quote: string, style: Style): void {
  breakLine(lines, true)
  for (const row of rows) {
    const header = row.every(cell => !cell || cell.tagName === 'TH') ? { header: true as const } : {}
    const line = lines.at(-1)!
    if (quote) line.push({ text: quote })
    row.forEach((cell, column) => {
      line.push({ text: '', cell: column, ...header })
      if (!cell) return
      const cellLines: Line[] = [[]]
      walk(cell, cellLines, 0, { ...style, cell: column, ...header })
      cellLines.filter(cellLine => cellLine.length).forEach((cellLine, index) => {
        if (index) line.push({ text: '\n', cell: column, ...header })
        line.push(...cellLine)
      })
    })
    lines.push([])
  }
  breakLine(lines, true)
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
    if (wrapped && body.trim() && !ITEM.test(body.trim()) && quoteLevel(previous) === level && !isHeaderText(previousBody) && !isHeaderText(body)) {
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
    const blocks = toBlocks(reply.body)
    if (blocks.length) newestFirst.push({ ...author, mine: false, blocks })
    author = reply.author ?? {}
    current = reply.rest
  }
  markMine(newestFirst, own)

  // Cap the length: drop the oldest messages, then cut the newest
  const messages: EmailThreadMessage[] = []
  let total = 0
  for (const message of newestFirst) {
    const length = blocksLength(message.blocks)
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
    const blocks = newest.blocks.filter((block) => {
      kept += blocksLength([block])
      return kept <= MAX_CHARS
    })
    truncated = blocks.length < newest.blocks.length
    newest.blocks = blocks.length ? blocks : newest.blocks.slice(0, 1)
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

// Blocks from lines: paragraphs at blank lines (lines inside one joined
// by line breaks, a leading field name marked as a label), runs of list
// items, runs of table rows, heading lines, and drawn lines as rules
// (never first, last or doubled). A list item's indented next line
// continues it, as plain-text lists wrap.
function toBlocks(lines: Line[]): EmailBlock[] {
  const blocks: EmailBlock[] = []
  let open: EmailBlock | undefined
  for (const line of lines) {
    if (line.some(piece => piece.cell !== undefined)) {
      const row = toRow(line)
      if (!row) continue
      if (open?.kind !== 'table') blocks.push(open = { kind: 'table', rows: [], numeric: [] })
      if (row.header && !open.rows.length && !open.header) open.header = row.cells
      else open.rows.push(row.cells)
      continue
    }
    const spans = tidy(line.map(clean))
    if (!spans.length) {
      open = undefined
      continue
    }
    const text = textOf(spans)
    if (RULE.test(text)) {
      open = undefined
      if (blocks.length && blocks.at(-1)!.kind !== 'rule') blocks.push({ kind: 'rule' })
      continue
    }
    if (spans.every(span => span.heading || !span.text.trim())) {
      open = undefined
      blocks.push({ kind: 'heading', spans })
      continue
    }
    const item = text.match(ITEM)
    if (item) {
      const number = Number.parseInt(item[1]!, 10)
      if (open?.kind !== 'list') {
        blocks.push(open = { kind: 'list', ordered: Number.isFinite(number), items: [] })
        if (number > 1) open.start = number
      }
      open.items.push(dropStart(spans, item[0].length))
      continue
    }
    if (open?.kind === 'list' && /^\s{2,}\S/.test(textOf(line))) {
      open.items.at(-1)!.push({ text: '\n' }, ...spans)
      continue
    }
    if (open?.kind !== 'paragraph') blocks.push(open = { kind: 'paragraph', spans: [] })
    else open.spans.push({ text: '\n' })
    open.spans.push(...labelled(spans))
  }
  while (blocks[0]?.kind === 'rule') blocks.shift()
  while (blocks.at(-1)?.kind === 'rule') blocks.pop()
  return blocks.map(finish)
}

// A table row's cells, by column; undefined if every cell is empty
function toRow(line: Line): { cells: Piece[][], header: boolean } | undefined {
  const cells: Piece[][] = []
  for (const piece of line) {
    if (piece.cell !== undefined) (cells[piece.cell] ??= []).push(piece)
  }
  const tidied = Array.from(cells, cell => tidy((cell ?? []).map(clean)))
  if (!tidied.some(cell => cell.length)) return undefined
  return { cells: tidied, header: line.some(piece => piece.header) }
}

// Links found, adjacent spans merged and parse-only fields dropped; a
// table learns which columns hold amounts
function finish(block: EmailBlock): EmailBlock {
  const spans = (pieces: Piece[]): EmailSpan[] => mergeSpans(pieces.flatMap(linkify)).map(output)
  switch (block.kind) {
    case 'paragraph':
    case 'heading':
      return { ...block, spans: spans(block.spans) }
    case 'list':
      return { ...block, items: block.items.map(spans) }
    case 'table': {
      const { header, rows } = alignHeader(block.header?.map(spans), block.rows.map(row => row.map(spans)))
      const numeric = Array.from({ length: Math.max(header?.length ?? 0, ...rows.map(row => row.length)) }, (_, column) => {
        const values = rows.map(row => textOf(row[column] ?? []).trim()).filter(Boolean)
        return values.length > 0 && values.every(value => NUMERIC.test(value))
      })
      return { kind: 'table', ...(header ? { header } : {}), rows, numeric }
    }
    default:
      return block
  }
}

// A heading over an empty column (<th colspan="2">Item</th> above an
// image and a name) moves onto the column beside it, then columns empty
// in every row go
function alignHeader(header: EmailSpan[][] | undefined, rows: EmailSpan[][][]): { header?: EmailSpan[][], rows: EmailSpan[][][] } {
  const filled = (cells: EmailSpan[][] | undefined, column: number) => !!cells?.[column]?.length
  const columns = Math.max(header?.length ?? 0, ...rows.map(row => row.length))
  const inBody = (column: number) => rows.some(row => filled(row, column))
  const moved = header && Array.from({ length: columns }, (_, column) => header[column] ?? [])
  if (moved) {
    for (let column = 0; column < columns; column++) {
      if (!moved[column]!.length || inBody(column)) continue
      const beside = [column + 1, column - 1].find(other => other >= 0 && other < columns && inBody(other) && !moved[other]!.length)
      if (beside === undefined) continue
      moved[beside] = moved[column]!
      moved[column] = []
    }
  }
  const keep = Array.from({ length: columns }, (_, column) => column).filter(column => inBody(column) || filled(moved, column))
  const pick = (cells: EmailSpan[][]) => keep.map(column => cells[column] ?? [])
  return { header: moved && pick(moved), rows: rows.map(pick) }
}

function output(piece: Piece): EmailSpan {
  const span: EmailSpan = { text: piece.text }
  if (piece.href) span.href = piece.href
  if (piece.label) span.label = true
  if (piece.strong) span.strong = true
  if (piece.em) span.em = true
  return span
}

// Without the invisible characters mail uses to pad preheaders
function clean(piece: Piece): Piece {
  return { ...piece, text: piece.text.replace(/[\u200B-\u200D\u034F\uFEFF\u00AD]/g, '') }
}

// The spans after their first `count` characters (a list marker)
function dropStart(spans: Piece[], count: number): Piece[] {
  let left = count
  const result: Piece[] = []
  for (const span of spans) {
    if (left >= span.text.length) {
      left -= span.text.length
      continue
    }
    result.push({ ...span, text: span.text.slice(left) })
    left = 0
  }
  return result
}

// Splits a leading "Field:" off a line's first plain span
function labelled(spans: Piece[]): Piece[] {
  const [first, ...rest] = spans
  const match = !first!.href && !first!.strong && first!.text.match(LABEL)
  if (!match) return spans
  return [{ text: match[1]!, label: true }, { ...first!, text: first!.text.slice(match[1]!.length).trimStart() }, ...rest]
}

function textOf(line: EmailSpan[]): string {
  return line.map(span => span.text).join('')
}

function blocksLength(blocks: EmailBlock[]): number {
  return textOf(blocks.flatMap((block) => {
    switch (block.kind) {
      case 'paragraph':
      case 'heading':
        return block.spans
      case 'list':
        return block.items.flat()
      case 'table':
        return [...(block.header ?? []), ...block.rows.flat()].flat()
      default:
        return []
    }
  })).length
}

function hasText(lines: Line[]): boolean {
  return lines.some(line => textOf(line).trim())
}

// Collapses runs of spaces and trims the line's ends
function tidy(line: Line): Piece[] {
  const spans = mergeSpans(line.map(span => ({ ...span, text: span.text.replace(/[ \t ]+/g, ' ') })))
  if (!spans.length) return []
  spans[0]!.text = spans[0]!.text.trimStart()
  spans.at(-1)!.text = spans.at(-1)!.text.trimEnd()
  return spans.filter(span => span.text)
}

// Adjacent spans styled alike (same link, weight, cell…) become one
function mergeSpans(spans: Piece[]): Piece[] {
  const merged: Piece[] = []
  for (const span of spans) {
    const last = merged.at(-1)
    if (last && !last.label && !span.label && sameStyle(last, span)) last.text += span.text
    else merged.push({ ...span })
  }
  return merged
}

function sameStyle(a: Piece, b: Piece): boolean {
  return a.href === b.href && a.strong === b.strong && a.em === b.em
    && a.heading === b.heading && a.cell === b.cell && a.header === b.header
}

// Bare URLs in text become links (plain text mail, "View online: https://…").
// Links whose text is the URL itself show a short host/path instead.
const URL_PATTERN = /<?(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]'])>?/g

function linkify(span: Piece): Piece[] {
  if (span.label) return [span]
  if (span.href) return [{ ...span, text: /^https?:\/\//.test(span.text.trim()) ? shortUrl(span.href) : span.text }]
  const result: Piece[] = []
  let last = 0
  for (const match of span.text.matchAll(URL_PATTERN)) {
    const href = safeHref(match[1]!)
    if (!href) continue
    result.push({ ...span, text: span.text.slice(last, match.index) }, { ...span, text: shortUrl(href), href })
    last = match.index! + match[0].length
  }
  result.push({ ...span, text: span.text.slice(last) })
  return result.filter(item => item.text)
}

function shortUrl(href: string): string {
  const url = new URL(href)
  const text = `${url.hostname.replace(/^www\./, '')}${url.pathname === '/' ? '' : url.pathname}`
  return text.length > MAX_LINK_TEXT ? `${text.slice(0, MAX_LINK_TEXT - 1)}…` : text
}
