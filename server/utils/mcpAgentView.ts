import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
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

  server.registerTool('update_view_data', {
    title: 'Update the view\'s data',
    description: 'Change the published view\'s own data (what {{data.…}} and { "bind": "data.…" } read) without resending its layout. JSON merge patch: objects merge, null removes a key, arrays and values replace. Use it for content that moves on (a parcel\'s progress, a score, a countdown\'s target).',
    inputSchema: { patch: z.record(z.string(), z.unknown()).describe('Merged into the view\'s data, e.g. { "parcel": { "step": 3, "status": "Out for delivery" } }.') },
  }, async ({ patch }) => {
    const result = await patchAgentViewData(patch)
    return 'error' in result ? mcpFailure(result.error) : mcpText({ updated: result.view.title, data: result.view.data })
  })

  server.registerTool('get_view_events', {
    title: 'Get answers from the view',
    description: 'Answers the household tapped on the view (choices options and reply buttons), oldest first, then clears the queue. Act on them (e.g. add ingredients for the chosen dinner), then update the view so it shows the outcome. The view also keeps the latest answer per question in currentView.answers (get_ui_catalogue).',
    inputSchema: { keep: z.boolean().optional().describe('Leave the queue as it is (peek).') },
  }, async ({ keep }) => {
    const events = await takeAgentViewEvents(keep)
    return mcpText(events.length ? events : 'No answers since the last call.')
  })

  server.registerTool('clear_view', {
    title: 'Clear the dashboard view',
    description: 'Remove the published view (and any unread answers). The dashboard goes back to its own layout.',
    annotations: { destructiveHint: false, idempotentHint: true },
  }, async () => {
    await Promise.all([publishAgentView(null), takeAgentViewEvents()])
    return mcpText('Cleared. The dashboard shows its own layout.')
  })
}
