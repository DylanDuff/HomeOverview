import type { EmailFeed } from '#shared/types/email'

// Where the dashboard's inbox comes from, in order: the household's IMAP
// accounts (imapSync.ts), else the list an agent published (MCP
// set_emails), else placeholder data so a fresh install isn't blank.
const DUMMY: EmailFeed = {
  emails: [
    {
      subject: 'Lease renewal paperwork',
      from: 'Property Manager <leasing@example.com>',
      summary: 'Sign and return the renewal agreement by Friday.',
    },
    {
      subject: 'Your electricity bill is ready',
      from: 'Energy Co <billing@example.com>',
      summary: 'The latest bill of $184.20 is due on the 4th.',
    },
  ],
}

export async function currentEmailFeed(): Promise<EmailFeed> {
  return (await getImapFeed()) ?? (await getPublishedEmails()) ?? DUMMY
}
