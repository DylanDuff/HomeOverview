import { Readability, isProbablyReaderable } from '@mozilla/readability'
import { parseHTML } from 'linkedom'
import { renderSVG } from 'uqr'
import type { LinkPreview } from '#shared/types/linkPreview'

// Below this, Readability usually grabbed a nav/teaser block, not an article
const MIN_ARTICLE_CHARS = 400

// This server can reach the home network (Home Assistant etc.), so refuse to
// fetch anything that isn't a public http(s) host.
const PRIVATE_HOST = /^(localhost|.*\.local|.*\.internal|.*\.thinky|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[?::1\]?$|\[?f[cd])/i

function parsePublicUrl(raw: unknown): URL {
  if (typeof raw !== 'string') {
    throw createError({ statusCode: 400, message: 'url query param required' })
  }
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw createError({ statusCode: 400, message: 'Invalid url' })
  }
  if (!['http:', 'https:'].includes(url.protocol) || PRIVATE_HOST.test(url.hostname)) {
    throw createError({ statusCode: 400, message: 'Only public http(s) urls are allowed' })
  }
  return url
}

// X-Frame-Options DENY/SAMEORIGIN, or a CSP frame-ancestors that isn't a
// wildcard, both stop the browser rendering the page in our iframe.
function allowsFraming(headers: Headers): boolean {
  if (headers.get('x-frame-options')) return false
  const ancestors = headers.get('content-security-policy')?.match(/frame-ancestors([^;]*)/i)
  return !ancestors || ancestors[1]!.trim() === '*'
}

function metaContent(document: Document, property: string): string | null {
  return document.querySelector(`meta[property="${property}"]`)?.getAttribute('content') ?? null
}

function hostnameOf(url: URL): string {
  return url.hostname.replace(/^www\./, '')
}

export default cached(async (event): Promise<LinkPreview> => {
  const requested = parsePublicUrl(getQuery(event).url)
  const qrSvg = renderSVG(requested.href, { border: 1 })
  const fallback: LinkPreview = {
    url: requested.href,
    mode: 'fallback',
    title: hostnameOf(requested),
    siteName: hostnameOf(requested),
    byline: null,
    leadImage: null,
    contentHtml: null,
    qrSvg,
  }

  let response
  try {
    response = await $fetch.raw<string>(requested.href, {
      responseType: 'text',
      headers: { 'User-Agent': 'Mozilla/5.0 HomeOverview/1.0' },
      timeout: 8000,
    })
  } catch {
    return fallback
  }

  const finalUrl = new URL(response.url || requested.href)
  const frameable = allowsFraming(response.headers)
  const { document } = parseHTML(response._data ?? '')
  const pageTitle = document.title?.trim() || fallback.title
  // Read before Readability runs — it mutates the document
  const ogImage = metaContent(document, 'og:image')

  const article = isProbablyReaderable(document) ? new Readability(document).parse() : null
  if (article?.content && (article.textContent?.length ?? 0) >= MIN_ARTICLE_CHARS) {
    return {
      ...fallback,
      url: finalUrl.href,
      mode: 'reader',
      title: article.title || pageTitle,
      siteName: article.siteName || hostnameOf(finalUrl),
      byline: article.byline || null,
      leadImage: article.content.includes('<img') ? null : ogImage,
      contentHtml: article.content,
    }
  }

  return {
    ...fallback,
    url: finalUrl.href,
    mode: frameable ? 'iframe' : 'fallback',
    title: pageTitle,
    siteName: hostnameOf(finalUrl),
  }
}, 60 * 30) // 30 minutes
