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

// What a button does. Household functions run through the same stores the
// built-in UI uses; `reply` sends an answer back to the agent instead
// (queued for get_view_events)
export type AgentAction =
  | { type: 'toggleLight', entityId: string }
  | { type: 'addTodo', list: string, text: string }
  | { type: 'setTheme', theme: string }
  | { type: 'openPanel', page: string }
  | { type: 'reply', value: string }

// A list of content either inline or read from the view's data
// ({ bind: 'data.parcels' }), so update_view_data can change it alone
export type AgentBound<T> = T[] | { bind: string }

export interface AgentListItem {
  title: string
  detail?: string
  // Right-aligned, e.g. a time or a price
  meta?: string
  icon?: string
}

export interface AgentTimelineItem {
  time?: string
  title: string
  detail?: string
  state?: 'done' | 'current' | 'upcoming'
}

export interface AgentChartPoint {
  label: string
  value: number
}

interface AgentBase {
  // Stable id, so a republished view keeps its elements (and their state)
  id?: string
  when?: AgentCondition
  // Columns to span inside a grid
  span?: number
  // ISO 8601: show only from / until these times (e.g. an outing's card
  // on its day, gone once it starts)
  from?: string
  until?: string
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
  // Content the agent brings (its own data, not the house's)
  | AgentBase & { type: 'list', items: AgentBound<AgentListItem>, numbered?: boolean, limit?: number }
  | AgentBase & { type: 'table', columns: string[], rows: AgentBound<string[]> }
  | AgentBase & { type: 'timeline', items: AgentBound<AgentTimelineItem>, direction?: 'column' | 'row' }
  | AgentBase & { type: 'progress', label: string, value: number | string, max?: number, detail?: string }
  | AgentBase & { type: 'countdown', to: string, label: string }
  | AgentBase & { type: 'chart', kind?: 'bar' | 'line', points: AgentBound<AgentChartPoint>, unit?: string }
  | AgentBase & { type: 'qr', value: string, caption?: string }
  | AgentBase & { type: 'image', src: string, alt: string, aspect?: 'wide' | 'square' | 'tall' }
  // A question for the household; the tapped option goes back to the agent
  | AgentBase & { type: 'choices', id: string, prompt?: string, options: string[] }
  // "Updated 12 min ago" from the view's last data change; amber once a
  // refresh (refreshMinutes) was missed
  | AgentBase & { type: 'updated' }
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
  // How often the agent means to refresh the data. `updated` parts turn
  // amber once that has passed with no update
  refreshMinutes?: number
  root: AgentNode
  // The agent's own content, bound with {{data.…}} or { bind: 'data.…' }.
  // update_view_data patches it without resending the layout
  data?: Record<string, unknown>
}

export interface PublishedAgentView extends AgentView {
  publishedAt: string
  // Last set_view or update_view_data
  dataUpdatedAt: string
  // Answers given on this view, by choices id (or button id for replies)
  answers?: Record<string, string>
}

// A tap on a choice or reply button, queued for the agent (get_view_events)
export interface AgentViewEvent {
  id: string
  at: string
  view: string
  // The choices part's id, or the button's id / label
  source: string
  value: string
}
