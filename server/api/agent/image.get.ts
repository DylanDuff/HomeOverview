// Images in the agent's view, fetched server-side so the frame only talks
// to this server. Only URLs the current view contains are proxied, so it
// can't be used to fetch anything else (and never LAN hosts).
const MAX_BYTES = 3_000_000

export default defineEventHandler(async (event) => {
  const url = parsePublicUrl(getQuery(event).url)
  const view = await getAgentView()
  if (!view || !JSON.stringify(view).includes(JSON.stringify(url.href).slice(1, -1))) {
    throw createError({ statusCode: 404, message: 'Not in the current view' })
  }
  const response = await fetchPublic(url)
  const type = response.headers.get('content-type') ?? ''
  if (!response.ok || !type.startsWith('image/') || type.includes('svg')) {
    throw createError({ statusCode: 502, message: 'Not an image' })
  }
  const body = new Uint8Array(await response.arrayBuffer())
  if (body.byteLength > MAX_BYTES) throw createError({ statusCode: 413, message: 'Image too large' })
  setResponseHeaders(event, { 'content-type': type, 'cache-control': 'public, max-age=3600' })
  return body
})

// Redirects are followed by hand so each hop gets the public-host check
async function fetchPublic(url: URL, hops = 3): Promise<Response> {
  const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(10_000) })
  const location = response.headers.get('location')
  if (response.status >= 300 && response.status < 400 && location && hops > 0) {
    return fetchPublic(parsePublicUrl(new URL(location, url).href), hops - 1)
  }
  return response
}
