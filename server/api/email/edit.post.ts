import type { EmailEdit } from '#shared/types/email'

const EDITS: EmailEdit[] = ['read', 'unread', 'archive']

// Changes one inbox message on its IMAP server: read / unread (opening it,
// Mark unread, long press > Mark as read) or archive (the reader's Archive)
export default defineEventHandler(async (event): Promise<{ ok: true }> => {
  const { id, edit } = await readBody<{ id?: unknown, edit?: unknown }>(event) ?? {}
  if (typeof id !== 'string') throw createError({ statusCode: 400, message: 'Expected an email id.' })
  if (!EDITS.includes(edit as EmailEdit)) throw createError({ statusCode: 400, message: `Expected edit: ${EDITS.join(', ')}.` })
  await editEmail(id, edit as EmailEdit)
  return { ok: true }
})
