// Tool results for the MCP server (server/utils/mcpServer.ts and the tool
// groups it registers): plain text or pretty JSON, and errors the agent can
// read and act on.

export function mcpText(value: unknown) {
  return { content: [{ type: 'text' as const, text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] }
}

export function mcpFailure(message: string) {
  return { ...mcpText(message), isError: true }
}

// The message a dashboard route rejected a request with (createError), for
// tools that write through the app's own routes
export function routeError(error: unknown): string {
  const { data, message } = error as { data?: { message?: string }, message?: string }
  return data?.message ?? message ?? String(error)
}
