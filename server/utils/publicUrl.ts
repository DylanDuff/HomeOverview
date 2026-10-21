// This server can reach the home network (Home Assistant etc.), so refuse to
// fetch anything that isn't a public http(s) host.
const PRIVATE_HOST = /^(localhost|.*\.local|.*\.internal|.*\.thinky|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[?::1\]?$|\[?f[cd])/i

export function parsePublicUrl(raw: unknown): URL {
  if (typeof raw !== 'string') {
    throw createError({ statusCode: 400, message: 'A URL is required' })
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
