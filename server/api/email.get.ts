interface EmailAction {
  id: string
  title: string
  desc: string
  sender: string
  action: 'ARCHIVE' | 'KEEP'
  labels: string[]
  reason: string
}

interface EmailResponse {
  actions: EmailAction[]
  summary: string
}

// Placeholder data until a direct email integration replaces n8n
const DUMMY: EmailResponse = {
  actions: [
    {
      id: 'dummy-1',
      title: 'Lease renewal paperwork',
      desc: 'Please sign and return the renewal agreement by Friday.',
      sender: 'Property Manager <leasing@example.com>',
      action: 'KEEP',
      labels: ['Home'],
      reason: 'Requires a signature before a deadline',
    },
    {
      id: 'dummy-2',
      title: 'Your electricity bill is ready',
      desc: 'Your latest bill of $184.20 is due on the 4th.',
      sender: 'Energy Co <billing@example.com>',
      action: 'KEEP',
      labels: ['Bills'],
      reason: 'Payment due soon',
    },
    {
      id: 'dummy-3',
      title: 'Weekend sale: 30% off',
      desc: 'Our biggest sale of the season starts now.',
      sender: 'Some Store <news@example.com>',
      action: 'ARCHIVE',
      labels: ['Promotions'],
      reason: 'Marketing email',
    },
  ],
  summary: 'Two emails need attention: a lease renewal and an electricity bill.',
}

export default defineEventHandler((): EmailResponse => DUMMY)
