// A view an agent composes over MCP (set_view) from the catalogue below and
// the dashboard renders (components/agent/). The agent picks parts, nests
// them and styles them with theme tokens; it never sends HTML, CSS or
// code. Strings may hold {{path}} bindings to live household data, so the
// view stays current without the agent republishing it.
// Spec for agents: docs/agent-ui.md.

// Spacing and size steps, mapped to the theme's spacing / type scale
export type AgentSpace = 'none' | 'xs' | 'sm' | 'md' | 'lg' | 'xl'
export type AgentTextSize = 'sm' | 'md' | 'lg' | 'xl' | 'display'
// Text colour roles, mapped to the theme's ink / accent / danger tokens
export type AgentTone = 'ink' | 'soft' | 'faint' | 'accent' | 'warm' | 'danger'
// Card surfaces, mapped to theme tokens (none = layout only)
export type AgentSurface = 'none' | 'glass' | 'tile' | 'warm' | 'accent'

// Show a part only while a bound value meets the test, e.g. a "lights on"
// card only while lightsOn > 0
export interface AgentCondition {
  bind: string
  op: 'truthy' | 'falsy' | 'eq' | 'ne' | 'gt' | 'lt'
  value?: string | number | boolean
}

// What a button does. A fixed set of household functions, run through the
// same stores the built-in UI uses
export type AgentAction =
  | { type: 'toggleLight', entityId: string }
  | { type: 'addTodo', list: string, text: string }
  | { type: 'setTheme', theme: string }
  | { type: 'openPanel', page: string }

interface AgentBase {
  // Stable id, so a republished view keeps its elements (and their state)
  id?: string
  when?: AgentCondition
  // Columns to span inside a grid
  span?: number
}

export type AgentNode =
  // Layout
  | AgentBase & { type: 'stack', direction?: 'row' | 'column', gap?: AgentSpace, align?: 'start' | 'center' | 'end' | 'stretch', justify?: 'start' | 'center' | 'end' | 'between', wrap?: boolean, children: AgentNode[] }
  | AgentBase & { type: 'grid', columns: number, gap?: AgentSpace, children: AgentNode[] }
  | AgentBase & { type: 'card', surface?: AgentSurface, padding?: AgentSpace, children: AgentNode[] }
  | AgentBase & { type: 'divider' }
  // Content
  | AgentBase & { type: 'heading', text: string, level?: 1 | 2 | 3, tone?: AgentTone }
  | AgentBase & { type: 'text', text: string, size?: AgentTextSize, tone?: AgentTone, weight?: 'regular' | 'medium' | 'bold', display?: boolean }
  | AgentBase & { type: 'icon', name: string, bold?: boolean, size?: AgentTextSize, tone?: AgentTone }
  | AgentBase & { type: 'stat', label: string, value: string, unit?: string, icon?: string }
  | AgentBase & { type: 'badge', text: string, tone?: AgentTone }
  // Live parts: bound to household data, interactive like the built-in UI
  | AgentBase & { type: 'clock', show?: 'time' | 'date' | 'both', size?: AgentTextSize }
  | AgentBase & { type: 'light', entityId: string, label?: string }
  | AgentBase & { type: 'todoList', list: string, limit?: number, title?: string }
  | AgentBase & { type: 'events', days?: number, limit?: number }
  | AgentBase & { type: 'button', label: string, icon?: string, action: AgentAction }
  // A whole built-in dashboard section, as-is
  | AgentBase & { type: 'section', name: AgentSectionName }

export type AgentNodeType = AgentNode['type']

export const AGENT_SECTIONS = ['summaryHeader', 'latestUpdates', 'news', 'weather', 'calendar', 'controls', 'lists'] as const
export type AgentSectionName = typeof AGENT_SECTIONS[number]

export interface AgentView {
  // Shown in Settings / to other agents; not rendered
  title: string
  // main: the view is the dashboard's main column.
  // inline: inserted under the header, the rest of the column stays.
  placement: 'main' | 'inline'
  // ISO 8601. The dashboard falls back to its own layout after this
  // (e.g. "party mode until midnight")
  expiresAt?: string
  root: AgentNode
}

export interface PublishedAgentView extends AgentView {
  publishedAt: string
}
