// A show's or movie's poster (250px), fetched from Sonarr / Radarr with the
// saved key so the page never needs it. Cached by the browser for a day.
export default defineEventHandler(async (event) => {
  const service = arrServiceParam(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) throw createError({ statusCode: 404 })
  const poster = await fetchArrPoster(service, id)
  if (!poster) throw createError({ statusCode: 404 })
  setResponseHeaders(event, { 'Content-Type': poster.type, 'Cache-Control': 'public, max-age=86400' })
  return Buffer.from(poster.body)
})
