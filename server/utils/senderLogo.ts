import { logoForDomain, type SenderLogo } from '#shared/utils/senderLogos'

// The bundled logo for a message's sender (shared/utils/senderLogos.ts),
// or none. The From domain alone is trivial to fake, so the logo is only
// given when the receiving server's Authentication-Results header says the
// message passed DMARC for that sender, or carries a passing DKIM
// signature from the same company's domain. Only the topmost
// Authentication-Results counts: it's the one our own mail server added;
// any below it came with the message and could say anything.
export function senderLogo(from: string, headers?: Buffer | string): SenderLogo | undefined {
  const logo = logoForDomain(senderAddress(from).split('@')[1])
  if (!logo || !headers) return undefined
  const results = firstHeader(headers.toString(), 'authentication-results')
  if (!results) return undefined
  return authenticatedDomains(results).some(domain => logoForDomain(domain) === logo) ? logo : undefined
}

// Unfolds continuation lines and returns the first header of that name
function firstHeader(raw: string, name: string): string | undefined {
  const unfolded = raw.replace(/\r?\n[ \t]+/g, ' ')
  const line = unfolded.split(/\r?\n/).find(item => item.toLowerCase().startsWith(`${name}:`))
  return line?.slice(name.length + 1)
}

// Domains a result vouches for: dmarc=pass header.from=…, dkim=pass header.d=…
function authenticatedDomains(results: string): string[] {
  return results.toLowerCase().split(';').flatMap((result) => {
    if (/\bdmarc\s*=\s*pass\b/.test(result)) return [result.match(/header\.from\s*=\s*"?([\w.-]+)/)?.[1]]
    if (/\bdkim\s*=\s*pass\b/.test(result)) return [result.match(/header\.d\s*=\s*"?([\w.-]+)/)?.[1] ?? result.match(/header\.i\s*=\s*"?[^@\s]*@([\w.-]+)/)?.[1]]
    return []
  }).filter((domain): domain is string => !!domain)
}
