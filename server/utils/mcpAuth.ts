import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'

// Who may call /mcp. Two routes in, either is enough:
//
//   Cloudflare Access (internet, via the tunnel): Access runs the OAuth flow
//   (Managed OAuth) and forwards a signed JWT in Cf-Access-Jwt-Assertion. We
//   verify it ourselves so a misconfigured tunnel can't bypass Access.
//
//   Bearer token (LAN): `Authorization: Bearer <NUXT_MCP_TOKEN>` for clients
//   that reach the app directly, e.g. Claude Code at homeview.thinky.

export interface AccessConfig {
  // e.g. "myteam.cloudflareaccess.com"
  teamDomain: string
  // The Access application's Application Audience (AUD) tag
  audience: string
  // Override for tests; defaults to the team's certs endpoint
  certsUrl?: string
}

// One key set per certs URL. jose caches keys and refetches on an unknown
// `kid`, which covers Access's key rotation.
const keySets = new Map<string, JWTVerifyGetKey>()

function keySetFor(certsUrl: string): JWTVerifyGetKey {
  let keySet = keySets.get(certsUrl)
  if (!keySet) {
    keySet = createRemoteJWKSet(new URL(certsUrl))
    keySets.set(certsUrl, keySet)
  }
  return keySet
}

export async function verifyAccessJwt(jwt: string, config: AccessConfig): Promise<boolean> {
  const issuer = `https://${config.teamDomain}`
  try {
    await jwtVerify(jwt, keySetFor(config.certsUrl ?? `${issuer}/cdn-cgi/access/certs`), {
      issuer,
      audience: config.audience,
    })
    return true
  }
  catch {
    return false
  }
}

// Constant-time compare, so response timing doesn't leak the token
export function bearerMatches(header: string | undefined, token: string): boolean {
  const presented = header?.replace(/^Bearer\s+/i, '') ?? ''
  let difference = presented.length ^ token.length
  for (let i = 0; i < token.length; i++) {
    difference |= (presented.charCodeAt(i) || 0) ^ token.charCodeAt(i)
  }
  return difference === 0
}
