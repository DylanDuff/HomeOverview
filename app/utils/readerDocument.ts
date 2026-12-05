import type { LinkPreview } from '#shared/types/linkPreview'

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

// Theme colours the reader needs, as the app's tokens (main.css) resolve them.
// The scheme has to match the app's: when an iframe's color-scheme differs
// from its parent's, the browser paints an opaque canvas behind it, so a dark
// theme's light ink lands on white and the article looks blank.
export interface ReaderColours {
  inkRgb: string // "r, g, b"
  link: string
  scheme: string // "light" | "dark"
}

const READER_TOKENS: { [K in keyof ReaderColours]: string } = {
  inkRgb: '--ink-rgb',
  link: '--link',
  scheme: '--color-scheme',
}
const FALLBACK_COLOURS: ReaderColours = { inkRgb: '255, 255, 255', link: 'rgb(130, 190, 255)', scheme: 'dark' }

// Read the current theme's values off <html>. Values are restricted to colour
// syntax since they're written into the srcdoc's <style>.
export function readerColours(): ReaderColours {
  if (typeof document === 'undefined') return FALLBACK_COLOURS
  const style = getComputedStyle(document.documentElement)
  const read = (key: keyof ReaderColours) => {
    const value = style.getPropertyValue(READER_TOKENS[key]).trim()
    return /^[\w\s,.()%#-]+$/.test(value) ? value : FALLBACK_COLOURS[key]
  }
  return { inkRgb: read('inkRgb'), link: read('link'), scheme: read('scheme') }
}

// Typography for extracted articles. Lives inside the iframe, so it can't
// leak into or inherit from the app. Background stays transparent so the
// popover panel shows through.
const READER_STYLES = `
  :root { color-scheme: var(--scheme); }
  html, body { margin: 0; background: transparent; }
  body {
    font-family: Figtree, system-ui, sans-serif;
    font-size: 1.25rem;
    line-height: 1.7;
    color: rgba(var(--ink-rgb), 0.85);
    padding: 2rem 2rem 4rem;
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
  }
  article { max-width: 44rem; margin: 0 auto; }
  h1 { font-size: 2.2rem; line-height: 1.2; font-weight: 600; color: rgb(var(--ink-rgb)); margin: 0 0 0.5rem; }
  h2, h3 { color: rgb(var(--ink-rgb)); line-height: 1.3; margin-top: 2rem; }
  .byline { color: rgba(var(--ink-rgb), 0.5); font-size: 1rem; margin: 0 0 2rem; }
  p { margin: 0 0 1.2rem; }
  a { color: var(--link); text-decoration: none; }
  img, video, figure { max-width: 100%; height: auto; border-radius: 0.75rem; }
  figure { margin: 1.5rem 0; }
  figcaption { font-size: 0.9rem; color: rgba(var(--ink-rgb), 0.5); margin-top: 0.4rem; }
  .lead { width: 100%; margin-bottom: 1.5rem; }
  blockquote { margin: 1.5rem 0; padding-left: 1rem; border-left: 3px solid rgba(var(--ink-rgb), 0.25); color: rgba(var(--ink-rgb), 0.7); }
  pre, code { font-size: 0.9rem; white-space: pre-wrap; }
`

// Full srcdoc for a reader-mode preview. The <base> resolves the article's
// relative image/link URLs against the source page; the iframe is sandboxed
// without scripts, so the third-party markup can't run anything.
export function readerDocument(preview: LinkPreview, colours: ReaderColours = FALLBACK_COLOURS): string {
  const byline = preview.byline ? `<p class="byline">${escapeHtml(preview.byline)}</p>` : ''
  const lead = preview.leadImage ? `<img class="lead" src="${escapeHtml(preview.leadImage)}" alt="">` : ''

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <base href="${escapeHtml(preview.url)}" target="_blank">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;600&display=swap">
  <style>:root { --ink-rgb: ${colours.inkRgb}; --link: ${colours.link}; --scheme: ${colours.scheme}; }${READER_STYLES}</style>
</head>
<body>
  <article>
    <h1>${escapeHtml(preview.title)}</h1>
    ${byline}
    ${lead}
    ${preview.contentHtml ?? ''}
  </article>
</body>
</html>`
}
