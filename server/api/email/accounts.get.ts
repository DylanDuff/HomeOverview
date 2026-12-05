import type { EmailAccountsResponse } from '#shared/types/email'

// The household's IMAP accounts with their live status. Never passwords.
export default defineEventHandler(async (): Promise<EmailAccountsResponse> => ({
  keyConfigured: canSeal(),
  accounts: (await getEmailAccounts()).map(viewEmailAccount),
}))
