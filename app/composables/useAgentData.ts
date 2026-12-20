import type { AgentBound, AgentCondition, PublishedAgentView } from '#shared/types/agentView'
import { agentData, fillBindings, meetsCondition, resolveBound, type AgentData } from '#shared/utils/agentData'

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

// House data plus the view's own (`data.…`, update_view_data)
type AgentViewData = AgentData & { data: Record<string, unknown> }

const AGENT_DATA_KEY: InjectionKey<ComputedRef<AgentViewData>> = Symbol('agentData')
const AGENT_ANSWERS_KEY: InjectionKey<ComputedRef<Record<string, string>>> = Symbol('agentAnswers')

// AgentView provides the data once; every part reads it from here
export function provideAgentData(view: Ref<PublishedAgentView>) {
  const house = useAgentData()
  const data = computed(() => ({ ...house.value, data: view.value.data ?? {} }))
  provide(AGENT_DATA_KEY, data)
  provide(AGENT_ANSWERS_KEY, computed(() => view.value.answers ?? {}))
  return data
}

export function useAgentBindings() {
  const data = inject(AGENT_DATA_KEY)!
  const answers = inject(AGENT_ANSWERS_KEY)!
  return {
    fill: (text: string) => fillBindings(text, data.value),
    shows: (condition?: AgentCondition) => !condition || meetsCondition(condition, data.value),
    rows: <T>(rows: AgentBound<T>) => resolveBound(rows, data.value),
    answer: (source: string) => answers.value[source],
  }
}
