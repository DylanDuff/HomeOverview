<script setup lang="ts">
import type { PanelCandidate } from '#shared/types/home'
import { domainOf } from '#shared/utils/devices'

// Settings sheet section: which HA devices the side panel's Home page shows
// and in what order. Shared by the household (stores/homePanel.ts); every
// change saves at once and reaches open dashboards over the live stream.
const homePanel = useHomePanelStore()
const { entities } = storeToRefs(homePanel)
// Not awaited: this mounts when the sheet opens, long after first render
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
  <section class="panel-settings">
    <span class="panel-settings__label">Home panel devices</span>

    <ul class="panel-settings__list">
      <li v-for="(entity, index) in shown" :key="entity.entityId" class="panel-settings__item">
        <AppIcon :name="domainIcon(entity.domain)" :size="22" class="panel-settings__icon" />
        <span class="panel-settings__text">
          <span class="panel-settings__name">{{ entity.name }}</span>
          <span class="panel-settings__sub">{{ 'missing' in entity ? 'Not found in Home Assistant' : subtitle(entity) }}</span>
        </span>
        <button class="panel-settings__button" :disabled="saving || index === 0" :aria-label="`Move ${entity.name} up`" @click="move(index, -1)">
          <AppIcon name="alt-arrow-up" :size="18" />
        </button>
        <button class="panel-settings__button" :disabled="saving || index === shown.length - 1" :aria-label="`Move ${entity.name} down`" @click="move(index, 1)">
          <AppIcon name="alt-arrow-down" :size="18" />
        </button>
        <button class="panel-settings__button" :disabled="saving" :aria-label="`Remove ${entity.name}`" @click="remove(entity.entityId)">
          <AppIcon name="close" :size="18" />
        </button>
      </li>
    </ul>

    <div class="panel-settings__actions">
      <button class="panel-settings__action" :aria-expanded="adding" @click="toggleAdding">
        <AppIcon :name="adding ? 'alt-arrow-up' : 'add'" :size="18" />
        {{ adding ? 'Done adding' : 'Add a device' }}
      </button>
      <button class="panel-settings__action" :disabled="saving" @click="run(homePanel.reset)">
        <AppIcon name="restart" :size="18" />
        Reset
      </button>
    </div>

    <div v-if="adding" class="panel-settings__add">
      <p v-if="available.length === 0" class="panel-settings__hint">Everything Home Assistant offers is already on the panel.</p>
      <div v-for="[area, group] in available" :key="area" class="panel-settings__group">
        <span class="panel-settings__group-name">{{ area }}</span>
        <button
          v-for="candidate in group"
          :key="candidate.entityId"
          class="panel-settings__item panel-settings__candidate"
          :disabled="saving"
          @click="add(candidate.entityId)"
        >
          <AppIcon :name="domainIcon(candidate.domain)" :size="22" class="panel-settings__icon" />
          <span class="panel-settings__text">
            <span class="panel-settings__name">{{ candidate.name }}</span>
            <span class="panel-settings__sub">{{ domainLabel(candidate.domain) }}</span>
          </span>
          <AppIcon name="add" :size="18" class="panel-settings__icon" />
        </button>
      </div>
    </div>

    <span class="panel-settings__hint">Shared by every screen in the house. Reset shows the TV and every light.</span>
    <p v-if="error" class="panel-settings__error">{{ error }}</p>
  </section>
</template>

<style scoped>
.panel-settings {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.panel-settings__label,
.panel-settings__group-name {
  font-size: var(--text-sm);
  letter-spacing: 0.3px;
  color: var(--white-trans-60);
}

.panel-settings__list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.panel-settings__item {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.4rem 0;
  border-top: 1px solid var(--white-trans-10);

  &:first-child {
    border-top: none;
  }
}

.panel-settings__icon {
  flex-shrink: 0;
  color: var(--white-trans-50);
}

.panel-settings__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  text-align: left;
}

.panel-settings__name {
  font-size: var(--text-base);
  color: var(--white-trans-90);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.panel-settings__sub,
.panel-settings__hint {
  font-size: var(--text-sm);
  color: var(--white-trans-50);
}

.panel-settings__button {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  border: none;
  border-radius: 50%;
  background: var(--white-trans-10);
  color: var(--white-trans-70);
  cursor: pointer;

  &:disabled {
    cursor: default;
    color: var(--white-trans-30);
  }
}

.panel-settings__actions {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 0.5rem;
}

.panel-settings__action {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  height: 2.75rem;
  border: none;
  border-radius: 999px;
  background: var(--white-trans-10);
  font: inherit;
  font-size: var(--text-base);
  color: var(--white-trans-90);
  cursor: pointer;

  &:disabled {
    cursor: default;
    color: var(--white-trans-50);
  }
}

.panel-settings__add {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.panel-settings__group {
  display: flex;
  flex-direction: column;
}

.panel-settings__candidate {
  width: 100%;
  border-right: none;
  border-bottom: none;
  border-left: none;
  background: none;
  font: inherit;
  cursor: pointer;

  &:nth-child(2) {
    border-top: none;
  }

  &:active {
    background: var(--white-trans-10);
  }
}

.panel-settings__error {
  font-size: var(--text-sm);
  color: rgb(255, 150, 130);
}
</style>
