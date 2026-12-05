<script setup lang="ts">
import type { BackdropConfigView } from '#shared/types/backdrop'

// The Unsplash access key row of Settings > Appearance > Background photo:
// a field to add one, or "saved" with a Remove button. The key is checked
// and sealed on the server (NUXT_EMAIL_KEY) and never shown again.
const props = defineProps<{
  config: BackdropConfigView
  busy: boolean
}>()
const emit = defineEmits<{
  save: [key: string]
  changed: [view: BackdropConfigView]
}>()

const key = ref('')
const removing = ref(false)

function submit() {
  if (key.value.trim()) emit('save', key.value)
  key.value = ''
}

async function remove() {
  removing.value = true
  try {
    emit('changed', await $fetch<BackdropConfigView>('/api/backdrop/unsplash-key', { method: 'DELETE' }))
  }
  finally {
    removing.value = false
  }
}

const needsKey = computed(() => !props.config.hasUnsplashKey || props.config.keyUnreadable)
</script>

<template>
  <SettingsRow v-if="!config.canSaveKey" label="Unsplash" hint="Set NUXT_EMAIL_KEY on the server first: it encrypts the access key." />
  <SettingsRow
    v-else-if="needsKey"
    label="Unsplash access key"
    hint="Free: at unsplash.com/developers, create an app and copy its Access Key."
  >
    <form class="unsplash-key" @submit.prevent="submit">
      <SettingsInput v-model="key" type="password" autocomplete="off" placeholder="Access key" aria-label="Unsplash access key" />
      <SettingsButton type="submit" strong :icon="busy ? 'refresh' : undefined" :spin="busy" :disabled="busy || !key.trim()">
        {{ busy ? 'Checking…' : 'Save' }}
      </SettingsButton>
    </form>
  </SettingsRow>
  <ul v-else class="unsplash-key__list">
    <SettingsItem title="Unsplash access key" subtitle="Saved and encrypted on the server." icon="gallery">
      <SettingsIconButton icon="close" label="Remove the Unsplash key" :disabled="removing" @click="remove" />
    </SettingsItem>
  </ul>
</template>

<style scoped>
.unsplash-key {
  display: flex;
  gap: 0.6rem;
}

.unsplash-key__list {
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
