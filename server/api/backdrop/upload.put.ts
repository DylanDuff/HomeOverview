import type { BackdropConfigView } from '#shared/types/backdrop'

// Replaces the uploaded background image and switches to it. The body is
// the image itself, with its Content-Type. Settings shrinks it first.
export default defineEventHandler(async (event): Promise<BackdropConfigView> => {
  const length = Number(getRequestHeader(event, 'content-length') ?? 0)
  if (length > MAX_UPLOAD_BYTES) throw createError({ statusCode: 413, message: 'That image is too large (12 MB at most).' })
  const type = (getRequestHeader(event, 'content-type') ?? '').split(';')[0]!.trim()
  const bytes = await readRawBody(event, false)
  return await saveBackdropUpload(bytes ? Buffer.from(bytes) : Buffer.alloc(0), type)
})
