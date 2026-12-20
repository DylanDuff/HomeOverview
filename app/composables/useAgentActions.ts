import type { AgentAction } from '#shared/types/agentView'
import { isThemeId } from '#shared/types/theme'
import { findLight, findList } from '#shared/utils/agentData'
import { isSidePageKey, type SidePageKey } from '#shared/utils/sidePages'

// Opens a side panel page; provided by DashboardPage, which owns the pager
export const OPEN_PANEL_KEY: InjectionKey<(page: SidePageKey) => void> = Symbol('openPanel')

// Runs an agent button's action through the same stores the built-in UI
// uses. Unknown targets (a light removed since publishing) do nothing.
export function useAgentActions() {
  const lights = useLightsStore()
  const todos = useTodosStore()
  const theme = useThemeStore()
  const openPanel = inject(OPEN_PANEL_KEY, () => {})

  return function run(action: AgentAction) {
    if (action.type === 'toggleLight') {
      const light = findLight(lights.lights ?? [], action.entityId)
      if (light) return lights.toggle(light)
    }
    else if (action.type === 'addTodo') {
      const list = findList(todos.lists ?? [], action.list)
      if (list) return todos.addItem(list.entityId, action.text)
    }
    else if (action.type === 'setTheme' && isThemeId(action.theme)) return theme.setTheme(action.theme)
    else if (action.type === 'openPanel' && isSidePageKey(action.page)) openPanel(action.page)
  }
}
