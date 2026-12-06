import type { EmailFeed } from '#shared/types/email'

// The dashboard's inbox: IMAP accounts, else agent-published, else dummy
// (server/utils/emailFeed.ts). `?fresh` re-reads every mailbox first (pull
// to refresh).
export default defineEventHandler(async (event): Promise<EmailFeed> => {
  if (wantsFresh(event)) await refreshEmailAccounts()
  return await currentEmailFeed()
})
