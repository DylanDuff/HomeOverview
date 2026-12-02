// Which Home Assistant entities the side panel's Home page shows, in order.
// Household-wide like the news feeds: Nitro storage (`config` mount),
// edited in Settings, pushed to open dashboards as a `panel` update.
// Until someone saves a layout it's the TV and then every light, which is
// what the panel showed before it was configurable.

const STORAGE_KEY = 'home-panel'

export const MAX_PANEL_ENTITIES = 40

async function defaultPanel(): Promise<string[]> {
  const states = await haFetch<HaState[]>('/api/states')
  return [MEDIA_PLAYER_ENTITY, ...states.filter(state => state.entity_id.startsWith('light.')).map(state => state.entity_id)]
}

export async function getPanelEntities(): Promise<string[]> {
  return (await useStorage('config').getItem<string[]>(STORAGE_KEY)) ?? await defaultPanel()
}

// null clears the saved layout, back to the default
export async function savePanelEntities(entities: string[] | null): Promise<string[]> {
  if (entities) await useStorage('config').setItem(STORAGE_KEY, entities)
  else await useStorage('config').removeItem(STORAGE_KEY)
  const saved = await getPanelEntities()
  publishHomeUpdate({ kind: 'panel', entities: saved })
  return saved
}
