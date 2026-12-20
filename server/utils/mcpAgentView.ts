import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { AGENT_SECTIONS } from '#shared/types/agentView'
import { THEMES } from '#shared/types/theme'
import { SIDE_PAGE_KEYS } from '#shared/utils/sidePages'
import { SOLAR_ICONS } from '../../app/utils/solarIcons'

// MCP tools for agent-composed views: the catalogue of parts with what
// they can reference right now, publishing a view, and clearing it.
// Registered by createMcpServer (server/utils/mcpServer.ts).
// Docs: docs/agent-ui.md.

export async function registerAgentViewTools(server: McpServer) {
  const guide = await useStorage('assets:docs').getItem<string>('agent-ui.md') ?? ''

  server.registerTool('get_ui_catalogue', {
    title: 'Get the dashboard UI catalogue',
    description: 'What a view (set_view) can reference right now: lights and to-do lists by id and name, every bindable {{path}} with its current value, built-in sections, icons, themes and panel pages, plus the view on screen now. Call this before set_view.',
    annotations: { readOnlyHint: true },
  }, async () => {
    const [context, current] = await Promise.all([loadAgentViewContext(), getAgentView()])
    return mcpText({
      lights: context.lights.map(light => ({ entityId: light.entityId, name: light.name, state: light.state })),
      todoLists: context.lists.map(list => ({ entityId: list.entityId, name: list.name })),
      bindings: context.data,
      sections: AGENT_SECTIONS,
      icons: SOLAR_ICONS,
      themes: THEMES,
      panelPages: SIDE_PAGE_KEYS,
      currentView: current,
    })
  })

  server.registerTool('set_view', {
    title: 'Publish a dashboard view',
    description: `Compose part of the household dashboard from the catalogue and publish it. It replaces any view already published and appears on screen immediately. Call get_ui_catalogue first and reference only what it lists. Rejected with errors when it breaks the limits; fix them and call it again. Follow this spec:\n\n${guide}`,
    inputSchema: AGENT_VIEW_INPUT,
  }, async (view) => {
    const { errors, warnings } = checkAgentView(view, await loadAgentViewContext())
    if (errors.length) return mcpFailure(`Not published. Fix these and call set_view again:\n- ${errors.join('\n- ')}`)
    const published = await publishAgentView(view)
    return mcpText(`Published "${view.title}" at ${published!.publishedAt}.${warnings.length ? `\nWarnings:\n- ${warnings.join('\n- ')}` : ''}`)
  })

  server.registerTool('clear_view', {
    title: 'Clear the dashboard view',
    description: 'Remove the published view. The dashboard goes back to its own layout.',
    annotations: { destructiveHint: false, idempotentHint: true },
  }, async () => {
    await publishAgentView(null)
    return mcpText('Cleared. The dashboard shows its own layout.')
  })
}
