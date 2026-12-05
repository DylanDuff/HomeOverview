import type { EmailAccountView } from '#shared/types/email'

// Edits an account. Leaving the password out keeps the saved one.
export default defineEventHandler(async (event): Promise<EmailAccountView> =>
  await updateEmailAccount(getRouterParam(event, 'id') ?? '', parseEmailAccountInput(await readBody(event))))
