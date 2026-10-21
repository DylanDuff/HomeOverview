import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'

// MCP endpoint (Streamable HTTP, stateless: a fresh server per request).
// Auth: a valid Cloudflare Access JWT or the NUXT_MCP_TOKEN bearer token
// (see server/utils/mcpAuth.ts). Disabled (404) when neither is configured.

export default defineEventHandler(async (event) => {
  const { mcpToken, cfAccessTeamDomain, cfAccessAud } = useRuntimeConfig()
  const accessConfigured = Boolean(cfAccessTeamDomain && cfAccessAud)
  if (!mcpToken && !accessConfigured) throw createError({ statusCode: 404 })

  const accessJwt = getHeader(event, 'cf-access-jwt-assertion')
  const viaAccess = accessConfigured && accessJwt
    ? await verifyAccessJwt(accessJwt, { teamDomain: cfAccessTeamDomain, audience: cfAccessAud })
    : false
  const viaBearer = Boolean(mcpToken) && bearerMatches(getHeader(event, 'authorization'), mcpToken)

  if (!viaAccess && !viaBearer) {
    throw createError({ statusCode: 401, message: 'Missing or invalid credentials' })
  }

  const server = await createMcpServer()
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  await server.connect(transport)
  return transport.handleRequest(toWebRequest(event))
})
