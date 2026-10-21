import type { LinkPreview } from '#shared/types/linkPreview'

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

// Typography for extracted articles. Lives inside the iframe, so it can't
// leak into or inherit from the app. Background stays transparent so the
// popover panel shows through.
const READER_STYLES = `
  :root { color-scheme: normal; }
  html, body { margin: 0; background: transparent; }
  body {
    font-family: Figtree, system-ui, sans-serif;
    font-size: 1.25rem;
    line-height: 1.7;
    color: rgba(255, 255, 255, 0.85);
    padding: 2rem 2rem 4rem;
    -webkit-user-select: none;
    user-select: none;
  }
  article { max-width: 44rem; margin: 0 auto; }
  h1 { font-size: 2.2rem; line-height: 1.2; font-weight: 600; color: #fff; margin: 0 0 0.5rem; }
  h2, h3 { color: #fff; line-height: 1.3; margin-top: 2rem; }
  .byline { color: rgba(255, 255, 255, 0.5); font-size: 1rem; margin: 0 0 2rem; }
  p { margin: 0 0 1.2rem; }
  a { color: rgb(130, 190, 255); text-decoration: none; }
  img, video, figure { max-width: 100%; height: auto; border-radius: 0.75rem; }
  figure { margin: 1.5rem 0; }
  figcaption { font-size: 0.9rem; color: rgba(255, 255, 255, 0.5); margin-top: 0.4rem; }
  .lead { width: 100%; margin-bottom: 1.5rem; }
  blockquote { margin: 1.5rem 0; padding-left: 1rem; border-left: 3px solid rgba(255, 255, 255, 0.25); color: rgba(255, 255, 255, 0.7); }
  pre, code { font-size: 0.9rem; white-space: pre-wrap; }
`

// Full srcdoc for a reader-mode preview. The <base> resolves the article's
// relative image/link URLs against the source page; the iframe is sandboxed
// without scripts, so the third-party markup can't run anything.
export function readerDocument(preview: LinkPreview): string {
  const byline = preview.byline ? `<p class="byline">${escapeHtml(preview.byline)}</p>` : ''
  const lead = preview.leadImage ? `<img class="lead" src="${escapeHtml(preview.leadImage)}" alt="">` : ''

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <base href="${escapeHtml(preview.url)}" target="_blank">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;600&display=swap">
  <style>${READER_STYLES}</style>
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
