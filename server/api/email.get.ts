import type { EmailFeed } from '#shared/types/email'

// The dashboard's inbox: IMAP accounts, else agent-published, else dummy
// (server/utils/emailFeed.ts)
export default defineEventHandler(async (): Promise<EmailFeed> => await currentEmailFeed())
