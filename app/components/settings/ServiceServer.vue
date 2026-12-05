<script setup lang="ts">
import type { SolarIconName } from '~/utils/solarIcons'

// One self-hosted server in Settings (Seerr, Sonarr, Radarr): its address
// and API key, or an Add button. The server checks both before saving,
// seals the key (NUXT_EMAIL_KEY) and never sends it back. `endpoint` is the
// config route (GET / PUT / DELETE) answering a ServerConfigView.
interface ServerConfigView {
  keyConfigured: boolean
  url: string | null
  keyUnreadable: boolean
}

const props = defineProps<{
  label: string
  endpoint: string
  icon: SolarIconName
  description: string
  placeholder: string
  // Where the key is found in that app
  keyHint: string
  // From the feed: last check's result, or why it failed
  status: { error: boolean, text: string }
}>()
// Saved or removed, so the parent can refresh its feed
const emit = defineEmits<{ changed: [] }>()

const { data, refresh } = useFetch<ServerConfigView>(props.endpoint, { key: `config:${props.endpoint}` })

const editing = ref(false)
const removing = ref(false)
const saving = ref(false)
const error = ref<string | null>(null)
const form = reactive({ url: '', apiKey: '' })

function startEditing() {
  form.url = data.value?.url ?? ''
  form.apiKey = ''
  error.value = null
  editing.value = true
}

const shownStatus = computed(() => data.value?.keyUnreadable
  ? { error: true, text: 'The saved API key can\'t be read. Enter it again.' }
  : props.status)

async function save() {
  saving.value = true
  error.value = null
  try {
    data.value = await $fetch<ServerConfigView>(props.endpoint, { method: 'PUT', body: { ...form } })
    editing.value = false
    emit('changed')
  }
  catch (failure) {
    error.value = (failure as { data?: { message?: string } }).data?.message ?? `Couldn't save ${props.label}.`
  }
  finally {
    saving.value = false
  }
}

async function remove() {
  removing.value = true
  try {
    data.value = await $fetch<ServerConfigView>(props.endpoint, { method: 'DELETE' })
    editing.value = false
  }
  finally {
    removing.value = false
    await refresh()
    emit('changed')
  }
}
</script>

<template>
  <SettingsGroup :title="label" :description="description">
    <form v-if="editing" @submit.prevent="save">
      <SettingsRow label="Address" hint="Where it runs, with its port. A home network address is fine.">
        <SettingsInput v-model="form.url" type="url" inputmode="url" autocapitalize="off" autocomplete="off" :placeholder="placeholder" :aria-label="`${label} address`" />
      </SettingsRow>
      <SettingsRow label="API key" :hint="data?.url ? 'Leave blank to keep the saved one.' : keyHint">
        <SettingsInput v-model="form.apiKey" type="password" autocomplete="new-password" :placeholder="data?.url ? 'Unchanged' : 'API key'" :aria-label="`${label} API key`" />
      </SettingsRow>
      <p v-if="error" class="service-server__error">{{ error }}</p>
      <div class="service-server__actions">
        <SettingsButton type="button" :disabled="saving" @click="editing = false">Cancel</SettingsButton>
        <SettingsButton type="submit" :icon="saving ? 'refresh' : undefined" :spin="saving" strong :disabled="saving || !form.url.trim()">
          {{ saving ? 'Checking…' : 'Save' }}
        </SettingsButton>
      </div>
    </form>

    <ul v-else-if="data?.url" class="service-server__list">
      <SettingsItem
        :title="data.url"
        :subtitle="shownStatus.text"
        :icon="shownStatus.error ? 'danger-circle' : icon"
        :class="{ 'service-server__item--error': shownStatus.error }"
      >
        <SettingsIconButton icon="pen" :label="`Edit ${label}`" :disabled="!data.keyConfigured" @click="startEditing" />
        <SettingsIconButton icon="close" :label="`Remove ${label}`" :disabled="removing" @click="remove" />
      </SettingsItem>
    </ul>

    <div v-else-if="data" class="service-server__add">
      <p class="service-server__hint">Not set up.</p>
      <SettingsButton icon="add" strong :disabled="!data.keyConfigured" @click="startEditing">Add {{ label }}</SettingsButton>
    </div>
  </SettingsGroup>
</template>

<style scoped>
.service-server__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.service-server__item--error :deep(.settings-item__subtitle),
.service-server__item--error :deep(.settings-item__icon) {
  color: var(--danger);
}

.service-server__add {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 0;
}

.service-server__hint {
  font-size: var(--text-sm);
  color: var(--ink-50);
}

.service-server__error {
  padding-top: 1rem;
  font-size: var(--text-sm);
  color: var(--danger);
}

.service-server__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.6rem;
  padding: 1rem 0;
}
</style>
