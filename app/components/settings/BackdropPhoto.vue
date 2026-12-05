<script setup lang="ts">
import {
  BACKDROP_INTERVALS,
  type BackdropConfigInput, type BackdropConfigView, type BackdropInterval, type BackdropSource,
} from '#shared/types/backdrop'

// Settings > Appearance: the household background photo, one setting for
// every theme whose backdrop is 'photo'. An uploaded image, one Unsplash
// photo, or Unsplash photos of a subject rotated on a timer. The Unsplash
// key is sealed on the server and never comes back. Docs: docs/backdrop.md.
// Awaited so the server renders the saved source; otherwise the page
// hydrates with a different tab selected and Vue keeps the stale classes
const { data: config } = await useFetch<BackdropConfigView>('/api/backdrop/config', { key: 'backdrop-config' })
const { photo: current } = storeToRefs(useBackdropStore())

const SOURCE_OPTIONS: { value: BackdropSource, label: string }[] = [
  { value: 'upload', label: 'Upload' },
  { value: 'unsplash', label: 'Unsplash' },
  { value: 'topic', label: 'Rotating' },
]
const SOURCE_HINTS: Record<BackdropSource, string> = {
  upload: 'One image of your own, shown on every screen.',
  unsplash: 'One photo picked from Unsplash.',
  topic: 'A new Unsplash photo of a subject you choose, on a timer.',
}
const INTERVAL_LABELS: Record<BackdropInterval, string> = { 15: '15 min', 60: 'Hourly', 360: '6 hours', 1440: 'Daily' }
const INTERVAL_OPTIONS = BACKDROP_INTERVALS.map(value => ({ value, label: INTERVAL_LABELS[value] }))
const TOPIC_PRESETS = ['Nature', 'Mountains', 'Ocean', 'Forest', 'Architecture', 'Night sky']

// The tab being set up; saved as the source once it has what it needs
const mode = ref<BackdropSource>(config.value?.source ?? 'upload')
watch(() => config.value?.source, (source) => {
  if (source) mode.value = source
})

const busy = ref(false)
const error = ref<string | null>(null)

async function save(body: BackdropConfigInput): Promise<boolean> {
  busy.value = true
  error.value = null
  try {
    config.value = await $fetch<BackdropConfigView>('/api/backdrop/config', { method: 'PUT', body })
    return true
  }
  catch (failure) {
    error.value = (failure as { data?: { message?: string } }).data?.message ?? 'Couldn\'t save the photo settings.'
    return false
  }
  finally {
    busy.value = false
  }
}

// Picking a tab that's already set up switches to it straight away
const ready = computed<Record<BackdropSource, boolean>>(() => ({
  upload: !!config.value?.hasUpload,
  unsplash: !!config.value?.photo && !!config.value?.hasUnsplashKey,
  topic: !!config.value?.topic && !!config.value?.hasUnsplashKey,
}))
watch(mode, (source) => {
  error.value = null
  if (source !== config.value?.source && ready.value[source]) save({ source })
})

// Upload: shrunk in the browser first (utils/shrinkImage.ts)
const fileInput = ref<HTMLInputElement | null>(null)
async function upload(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  busy.value = true
  error.value = null
  try {
    const image = await shrinkImage(file)
    config.value = await $fetch<BackdropConfigView>('/api/backdrop/upload', { method: 'PUT', body: image, headers: { 'Content-Type': image.type } })
  }
  catch (failure) {
    error.value = (failure as { data?: { message?: string } }).data?.message ?? (failure as Error).message ?? 'Couldn\'t upload that image.'
  }
  finally {
    busy.value = false
    if (fileInput.value) fileInput.value.value = ''
  }
}

const topic = ref(config.value?.topic ?? '')
watch(() => config.value?.topic, (saved) => {
  if (saved) topic.value = saved
})
function saveTopic(subject = topic.value) {
  topic.value = subject
  if (subject.trim()) save({ source: 'topic', topic: subject })
}
const interval = computed({
  get: () => config.value?.intervalMinutes ?? 60,
  set: (intervalMinutes: BackdropInterval) => { save({ intervalMinutes }) },
})

const status = computed(() => {
  if (config.value?.keyUnreadable) return 'The saved Unsplash key can\'t be read. Enter it again.'
  if (config.value?.source === 'topic' && config.value.error) return config.value.error
  return null
})
</script>

<template>
  <SettingsGroup title="Background photo" description="Shared by every screen and every theme that shows a photo.">
    <SettingsRow label="Source" :hint="SOURCE_HINTS[mode]">
      <SegmentedControl v-model="mode" :options="SOURCE_OPTIONS" label="Photo source" />
    </SettingsRow>

    <SettingsRow v-if="mode === 'upload'" label="Image" hint="JPEG, PNG or WebP. Large photos are scaled down before they're sent.">
      <img
        v-if="config?.hasUpload && current && !current.sizable"
        class="backdrop-settings__preview"
        :src="current.src"
        alt="The uploaded background image"
      >
      <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp" class="backdrop-settings__file" @change="upload">
      <SettingsButton :icon="busy ? 'refresh' : 'upload'" :spin="busy" strong :disabled="busy" @click="fileInput?.click()">
        {{ config?.hasUpload ? 'Replace image' : 'Choose image' }}
      </SettingsButton>
    </SettingsRow>

    <template v-else-if="config">
      <SettingsUnsplashKey :config="config" :busy="busy" @save="unsplashKey => save({ unsplashKey })" @changed="view => (config = view)" />

      <SettingsRow v-if="mode === 'unsplash' && config.hasUnsplashKey" label="Photo" :hint="config.photo ? `Showing ${config.photo.alt ?? 'a photo'} by ${config.photo.author}.` : 'Search Unsplash and tap a photo to use it.'">
        <SettingsUnsplashPicker :selected="config.photo?.id ?? null" :disabled="busy" @pick="photoId => save({ source: 'unsplash', photoId })" />
      </SettingsRow>

      <template v-if="mode === 'topic' && config.hasUnsplashKey">
        <SettingsRow label="Show photos of" hint="Any subject Unsplash can search for.">
          <form class="backdrop-settings__inline" @submit.prevent="saveTopic()">
            <SettingsInput v-model="topic" placeholder="e.g. mountains" aria-label="Photo subject" maxlength="60" />
            <SettingsButton type="submit" strong :disabled="busy || !topic.trim()">Save</SettingsButton>
          </form>
          <div class="backdrop-settings__chips">
            <button
              v-for="preset in TOPIC_PRESETS"
              :key="preset"
              type="button"
              class="backdrop-settings__chip"
              :class="{ 'backdrop-settings__chip--active': config.topic === preset }"
              :disabled="busy"
              @click="saveTopic(preset)"
            >
              {{ preset }}
            </button>
          </div>
        </SettingsRow>
        <SettingsRow label="New photo" hint="Free Unsplash keys allow 50 requests an hour; each one fetches 30 photos.">
          <SegmentedControl v-model="interval" :options="INTERVAL_OPTIONS" label="How often the photo changes" />
        </SettingsRow>
      </template>
    </template>

    <p v-if="error || status" class="backdrop-settings__error">{{ error ?? status }}</p>
  </SettingsGroup>
</template>

<style scoped>
.backdrop-settings__preview {
  width: 100%;
  max-height: 12rem;
  object-fit: cover;
  border-radius: var(--radius-lg);
}

.backdrop-settings__file {
  display: none;
}

.backdrop-settings__inline {
  display: flex;
  gap: 0.6rem;
}

.backdrop-settings__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.backdrop-settings__chip {
  height: 2.75rem;
  padding: 0 1rem;
  border: 1px solid var(--ink-20);
  border-radius: var(--radius-pill);
  background: none;
  font: inherit;
  font-size: var(--text-sm);
  color: var(--ink-70);
  cursor: pointer;
}

.backdrop-settings__chip--active {
  background: var(--selected);
  border-color: transparent;
  color: var(--on-selected);
}

.backdrop-settings__error {
  padding-bottom: 1rem;
  font-size: var(--text-sm);
  color: var(--danger);
}
</style>
