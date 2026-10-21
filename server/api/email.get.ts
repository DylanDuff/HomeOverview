import type { EmailFeed } from '#shared/types/email'

// The agent-published email list (MCP set_emails), or placeholder data until
// an agent has published one.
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

export default defineEventHandler(async (): Promise<EmailFeed> => {
  return (await getPublishedEmails()) ?? DUMMY
})
