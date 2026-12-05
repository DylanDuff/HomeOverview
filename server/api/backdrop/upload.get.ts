// The uploaded background image. Its URL carries ?v=<version>, so it can be
// cached for good: a new upload gets a new URL.
export default defineEventHandler(async (event) => {
  const upload = await readBackdropUpload()
  if (!upload) throw createError({ statusCode: 404, message: 'No image uploaded.' })
  setResponseHeaders(event, {
    'Content-Type': upload.type,
    'Cache-Control': 'public, max-age=31536000, immutable',
  })
  return upload.bytes
})
