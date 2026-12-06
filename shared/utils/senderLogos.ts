// Logos we bundle for well-known senders (public/sender-logos/<id>.svg),
// shown instead of initials in the inbox and the email reader. Never taken
// from the email itself. Matched by the sender's domain or any subdomain
// (receipts@stripe.com, no-reply@accounts.google.com), and only shown when
// the receiving server authenticated that domain (server/utils/senderLogo.ts),
// so a spoofed From can't borrow a trusted logo. Docs: docs/email.md.
//
// Only company domains: never a mail provider's personal domain (gmail.com,
// icloud.com), whose senders are people, not the company.
export const SENDER_LOGOS = {
  'google': ['google.com'],
  'apple': ['apple.com'],
  'cloudflare': ['cloudflare.com'],
  'stripe': ['stripe.com'],
  'origin-energy': ['originenergy.com.au'],
} as const satisfies Record<string, readonly string[]>

export type SenderLogo = keyof typeof SENDER_LOGOS

// The logo whose domain is `domain` or a parent of it
export function logoForDomain(domain: string | undefined): SenderLogo | undefined {
  if (!domain) return undefined
  const host = domain.toLowerCase().replace(/\.$/, '')
  for (const [logo, domains] of Object.entries(SENDER_LOGOS) as [SenderLogo, readonly string[]][]) {
    if (domains.some(base => host === base || host.endsWith(`.${base}`))) return logo
  }
  return undefined
}
