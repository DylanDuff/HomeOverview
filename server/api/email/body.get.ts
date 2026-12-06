import type { EmailBody } from '#shared/types/email'

// One message's text for the reader, quoted replies and signature removed
export default defineEventHandler(async (event): Promise<EmailBody> => {
  const { id } = getQuery(event)
  if (typeof id !== 'string') throw createError({ statusCode: 400, message: 'Expected an email id.' })
  return readEmailBody(id)
})
