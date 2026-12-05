import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

// Encrypts secrets (IMAP passwords, Seerr / Sonarr / Radarr API keys) before they reach Nitro storage, with
// AES-256-GCM keyed from NUXT_EMAIL_KEY. The key lives only in the server's
// environment, so a copied or backed-up .data folder doesn't leak passwords.
// Changing the key makes saved secrets unreadable (they must be re-entered).

export interface SealedSecret {
  iv: string
  tag: string
  data: string
}

function secretKey(): Buffer | null {
  const { emailKey } = useRuntimeConfig()
  return emailKey ? createHash('sha256').update(emailKey).digest() : null
}

export function canSeal(): boolean {
  return secretKey() !== null
}

export function seal(plain: string): SealedSecret {
  const key = secretKey()
  if (!key) throw new Error('NUXT_EMAIL_KEY is not set')
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  return { iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: data.toString('base64') }
}

// Throws when the key is missing or differs from the one that sealed it
export function unseal(sealed: SealedSecret): string {
  const key = secretKey()
  if (!key) throw new Error('NUXT_EMAIL_KEY is not set')
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(sealed.iv, 'base64'))
  decipher.setAuthTag(Buffer.from(sealed.tag, 'base64'))
  return Buffer.concat([decipher.update(Buffer.from(sealed.data, 'base64')), decipher.final()]).toString('utf8')
}
