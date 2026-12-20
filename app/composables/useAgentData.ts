import type { AgentCondition } from '#shared/types/agentView'
import { agentData, fillBindings, meetsCondition, type AgentData } from '#shared/utils/agentData'

// Live values agent views bind to with {{path}}, built from the stores the
// rest of the dashboard renders, so a bound value and the built-in UI never
// disagree. Docs: docs/agent-ui.md#bindings.
export function useAgentData() {
  const { lights } = storeToRefs(useLightsStore())
  const { lists } = storeToRefs(useTodosStore())
  const { events } = storeToRefs(useCalendarStore())
  const { data: weather } = storeToRefs(useWeatherStore())
  const { now, hour, formattedTime, formattedDate } = useDateTime()

  return computed(() => agentData({
    now: now.value,
    time: formattedTime.value,
    date: formattedDate.value,
    hour: Math.floor(hour.value),
    lights: lights.value ?? [],
    lists: lists.value ?? [],
    events: events.value ?? [],
    forecast: weather.value?.list ?? [],
  }))
}

const AGENT_DATA_KEY: InjectionKey<ComputedRef<AgentData>> = Symbol('agentData')

// AgentView provides the data once; every part reads it from here
export function provideAgentData() {
  const data = useAgentData()
  provide(AGENT_DATA_KEY, data)
  return data
}

export function useAgentBindings() {
  const data = inject(AGENT_DATA_KEY)!
  return {
    fill: (text: string) => fillBindings(text, data.value),
    shows: (condition?: AgentCondition) => !condition || meetsCondition(condition, data.value),
  }
}
