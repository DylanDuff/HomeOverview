<script setup lang="ts">
import type { SeerrConfigView } from '#shared/types/seerr'

// Settings page section: the household's Seerr server, behind the side
// panel's Requests page. The API key is encrypted on the server (like IMAP
// passwords) and never sent back. Docs: docs/seerr.md.
const { data, refresh } = useFetch<SeerrConfigView>('/api/seerr/config', { key: 'seerr-config' })
const seerr = useSeerrStore()
const { now } = useDateTime()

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

const status = computed(() => {
  const feed = seerr.data
  if (data.value?.keyUnreadable) return { error: true, text: 'The saved API key can\'t be read. Enter it again.' }
  if (feed?.error) return { error: true, text: feed.error }
  if (!feed?.checkedAt) return { error: false, text: 'Checking…' }
  const waiting = feed.requests.length
  return { error: false, text: `${waiting === 0 ? 'No requests' : waiting === 1 ? '1 request' : `${waiting} requests`} waiting, checked ${timeAgo(feed.checkedAt, now.value)}` }
})

async function save() {
  saving.value = true
  error.value = null
  try {
    data.value = await $fetch<SeerrConfigView>('/api/seerr/config', { method: 'PUT', body: { ...form } })
    editing.value = false
    await refreshNuxtData('seerr')
  }
  catch (failure) {
    error.value = (failure as { data?: { message?: string } }).data?.message ?? 'Couldn\'t save Seerr.'
  }
  finally {
    saving.value = false
  }
}

async function remove() {
  removing.value = true
  try {
    data.value = await $fetch<SeerrConfigView>('/api/seerr/config', { method: 'DELETE' })
    editing.value = false
  }
  finally {
    removing.value = false
    await Promise.all([refresh(), refreshNuxtData('seerr')])
  }
}
</script>

<template>
  <SettingsGroup
    v-if="data && !data.keyConfigured"
    title="Setup needed"
    description="The API key is encrypted with a key that only the server knows (the same one email uses). Add NUXT_EMAIL_KEY to the server's .env (openssl rand -hex 32 makes one), restart it, then come back here."
  />

  <SettingsGroup title="Server" description="Shared by every screen in the house. Requests waiting for approval show on the side panel's Requests page.">
    <ul v-if="data?.url" class="seerr-settings__list">
      <SettingsItem
        :title="data.url"
        :subtitle="status.text"
        :icon="status.error ? 'danger-circle' : 'clapperboard-play'"
        :class="{ 'seerr-settings__item--error': status.error }"
      >
        <SettingsIconButton icon="pen" label="Edit Seerr" :disabled="!data.keyConfigured || editing" @click="startEditing" />
        <SettingsIconButton icon="close" label="Remove Seerr" :disabled="removing" @click="remove" />
      </SettingsItem>
    </ul>
    <template v-else-if="data && !editing">
      <p class="seerr-settings__hint">Not set up. The Requests page stays empty until you add it.</p>
      <div class="seerr-settings__add">
        <SettingsButton icon="add" strong :disabled="!data.keyConfigured" @click="startEditing">Add Seerr</SettingsButton>
      </div>
    </template>
  </SettingsGroup>

  <SettingsGroup v-if="editing" :title="data?.url ? 'Edit Seerr' : 'Add Seerr'" description="It checks the address and key before saving.">
    <form @submit.prevent="save">
      <SettingsRow label="Address" hint="Where Seerr runs, with its port. A home network address is fine.">
        <SettingsInput v-model="form.url" type="url" inputmode="url" autocapitalize="off" autocomplete="off" placeholder="http://192.168.1.20:5055" aria-label="Seerr address" />
      </SettingsRow>
      <SettingsRow label="API key" :hint="data?.url ? 'Leave blank to keep the saved one.' : 'In Seerr: Settings > General > API Key.'">
        <SettingsInput v-model="form.apiKey" type="password" autocomplete="new-password" :placeholder="data?.url ? 'Unchanged' : 'API key'" aria-label="API key" />
      </SettingsRow>
      <p v-if="error" class="seerr-settings__error">{{ error }}</p>
      <div class="seerr-settings__actions">
        <SettingsButton type="button" :disabled="saving" @click="editing = false">Cancel</SettingsButton>
        <SettingsButton type="submit" :icon="saving ? 'refresh' : undefined" :spin="saving" strong :disabled="saving || !form.url.trim()">
          {{ saving ? 'Checking…' : 'Save' }}
        </SettingsButton>
      </div>
    </form>
  </SettingsGroup>
</template>

<style scoped>
.seerr-settings__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.seerr-settings__item--error :deep(.settings-item__subtitle),
.seerr-settings__item--error :deep(.settings-item__icon) {
  color: var(--danger);
}

.seerr-settings__hint {
  padding: 1rem 0 0;
  font-size: var(--text-sm);
  color: var(--ink-50);
}

.seerr-settings__add {
  display: flex;
  padding: 1rem 0;
}

.seerr-settings__error {
  padding-top: 1rem;
  font-size: var(--text-sm);
  color: var(--danger);
}

.seerr-settings__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.6rem;
  padding: 1rem 0;
}
</style>
