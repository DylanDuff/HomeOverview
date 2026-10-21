import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'

// MCP endpoint (Streamable HTTP, stateless: a fresh server per request).
// Requires `Authorization: Bearer <NUXT_MCP_TOKEN>`; disabled when unset.

// Constant-time compare, so response timing doesn't leak the token
function authorised(header: string | undefined, token: string): boolean {
  const presented = header?.replace(/^Bearer\s+/i, '') ?? ''
  let difference = presented.length ^ token.length
  for (let i = 0; i < token.length; i++) {
    difference |= (presented.charCodeAt(i) || 0) ^ token.charCodeAt(i)
  }
  return difference === 0
}

export default defineEventHandler(async (event) => {
  const { mcpToken } = useRuntimeConfig()
  if (!mcpToken) throw createError({ statusCode: 404 })
  if (!authorised(getHeader(event, 'authorization'), mcpToken)) {
    throw createError({ statusCode: 401, message: 'Missing or invalid bearer token' })
  }

  const server = await createMcpServer()
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  await server.connect(transport)
  return transport.handleRequest(toWebRequest(event))
})
