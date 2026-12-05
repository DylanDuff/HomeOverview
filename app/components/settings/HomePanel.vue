<script setup lang="ts">
import type { PanelCandidate } from '#shared/types/home'
import { domainOf } from '#shared/utils/devices'

// Settings page section: which HA devices the side panel's Home page shows
// and in what order. Shared by the household (stores/homePanel.ts); every
// change saves at once and reaches open dashboards over the live stream.
const homePanel = useHomePanelStore()
const { entities } = storeToRefs(homePanel)
// Not awaited: nothing on the dashboard waits for the candidate list
const { data: candidates, refresh } = useFetch<PanelCandidate[]>('/api/ha/entities', { key: 'panel-candidates', default: () => [] })

const adding = ref(false)
const saving = ref(false)
const error = ref<string | null>(null)

const candidateById = computed(() => new Map(candidates.value.map(candidate => [candidate.entityId, candidate])))

// An entity HA no longer reports still shows here, so it can be removed
const shown = computed(() => (entities.value ?? []).map(entityId => candidateById.value.get(entityId)
  ?? { entityId, name: entityId, domain: domainOf(entityId), area: null, missing: true }))

// Not on the panel yet, grouped by area (no area last), then by type and name
const available = computed(() => {
  const groups = new Map<string, PanelCandidate[]>()
  const onPanel = new Set(entities.value ?? [])
  const sorted = candidates.value
    .filter(candidate => !onPanel.has(candidate.entityId))
    .sort((a, b) => a.domain.localeCompare(b.domain) || a.name.localeCompare(b.name))
  for (const candidate of sorted) {
    const area = candidate.area ?? 'Other'
    groups.set(area, [...(groups.get(area) ?? []), candidate])
  }
  return [...groups.entries()].sort(([a], [b]) => (a === 'Other' ? 1 : b === 'Other' ? -1 : a.localeCompare(b)))
})

async function run(change: () => Promise<void>) {
  saving.value = true
  error.value = null
  try {
    await change()
  }
  catch (failure) {
    error.value = (failure as { data?: { message?: string } }).data?.message ?? 'Couldn\'t save the panel.'
  }
  finally {
    saving.value = false
  }
}

const save = (next: string[]) => run(() => homePanel.save(next))

function move(index: number, offset: -1 | 1) {
  const next = [...(entities.value ?? [])]
  const [entity] = next.splice(index, 1)
  next.splice(index + offset, 0, entity!)
  save(next)
}

function remove(entityId: string) {
  save((entities.value ?? []).filter(id => id !== entityId))
}

function add(entityId: string) {
  save([...(entities.value ?? []), entityId])
}

function subtitle(candidate: { domain: string, area: string | null }) {
  return [domainLabel(candidate.domain), candidate.area].filter(Boolean).join(' · ')
}

function toggleAdding() {
  adding.value = !adding.value
  if (adding.value) refresh()
}
</script>

<template>
  <SettingsGroup title="On the panel" description="Shared by every screen in the house, in this order.">
    <ul class="home-panel__list">
      <SettingsItem
        v-for="(entity, index) in shown"
        :key="entity.entityId"
        :icon="domainIcon(entity.domain)"
        :title="entity.name"
        :subtitle="'missing' in entity ? 'Not found in Home Assistant' : subtitle(entity)"
      >
        <SettingsIconButton icon="alt-arrow-up" :label="`Move ${entity.name} up`" :disabled="saving || index === 0" @click="move(index, -1)" />
        <SettingsIconButton icon="alt-arrow-down" :label="`Move ${entity.name} down`" :disabled="saving || index === shown.length - 1" @click="move(index, 1)" />
        <SettingsIconButton icon="close" :label="`Remove ${entity.name}`" :disabled="saving" @click="remove(entity.entityId)" />
      </SettingsItem>
    </ul>
    <p v-if="shown.length === 0" class="home-panel__hint">Nothing on the panel yet.</p>
  </SettingsGroup>

  <div class="home-panel__actions">
    <SettingsButton :icon="adding ? 'alt-arrow-up' : 'add'" :aria-expanded="adding" @click="toggleAdding">
      {{ adding ? 'Done adding' : 'Add a device' }}
    </SettingsButton>
    <SettingsButton icon="restart" :disabled="saving" @click="run(homePanel.reset)">
      Reset to TV and lights
    </SettingsButton>
  </div>
  <p v-if="error" class="home-panel__error">{{ error }}</p>

  <template v-if="adding">
    <p v-if="available.length === 0" class="home-panel__hint">Everything Home Assistant offers is already on the panel.</p>
    <SettingsGroup v-for="[area, group] in available" :key="area" :title="area">
      <SettingsItem
        v-for="candidate in group"
        :key="candidate.entityId"
        as="button"
        :icon="domainIcon(candidate.domain)"
        :title="candidate.name"
        :subtitle="domainLabel(candidate.domain)"
        :disabled="saving"
        @click="add(candidate.entityId)"
      >
        <AppIcon name="add" :size="18" class="home-panel__add-icon" />
      </SettingsItem>
    </SettingsGroup>
  </template>
</template>

<style scoped>
.home-panel__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.home-panel__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.6rem;
}

.home-panel__hint {
  padding: 1rem 0.25rem;
  font-size: var(--text-sm);
  color: var(--ink-50);
}

.home-panel__add-icon {
  flex-shrink: 0;
  color: var(--ink-50);
}

.home-panel__error {
  font-size: var(--text-sm);
  color: var(--danger);
}

@media (max-width: 30rem) {
  .home-panel__actions {
    grid-template-columns: 1fr;
  }
}
</style>
