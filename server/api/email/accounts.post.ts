import type { EmailAccountView } from '#shared/types/email'

// Adds an account. It must log in before it's saved.
export default defineEventHandler(async (event): Promise<EmailAccountView> =>
  await addEmailAccount(parseEmailAccountInput(await readBody(event))))
