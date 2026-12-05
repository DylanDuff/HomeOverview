// Marks one inbox message as read on its IMAP server (long press > Mark as read)
export default defineEventHandler(async (event): Promise<{ ok: true }> => {
  const { id } = await readBody<{ id?: unknown }>(event) ?? {}
  if (typeof id !== 'string') throw createError({ statusCode: 400, message: 'Expected an email id.' })
  await markEmailRead(id)
  return { ok: true }
})
